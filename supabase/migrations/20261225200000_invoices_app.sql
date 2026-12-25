-- The invoice app, in its own schema: the Supabase project is shared by the portfolio's apps.
create schema if not exists invoices;
grant usage on schema invoices to anon, authenticated, service_role;

-- An invoice's lines: a list of { name, quantity, price }, and nothing else.
create function invoices.lines_ok(lines jsonb, is_final boolean) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  line jsonb;
begin
  if jsonb_typeof(lines) <> 'array' or jsonb_array_length(lines) > 50 then return false; end if;
  if is_final and jsonb_array_length(lines) = 0 then return false; end if;
  for line in select * from jsonb_array_elements(lines) loop
    if jsonb_typeof(line) <> 'object' or line - 'name' - 'quantity' - 'price' <> '{}'::jsonb then return false; end if;
    if jsonb_typeof(line -> 'name') is distinct from 'string' or char_length(line ->> 'name') > 120 then return false; end if;
    if jsonb_typeof(line -> 'quantity') is distinct from 'number' or jsonb_typeof(line -> 'price') is distinct from 'number' then return false; end if;
    if (line ->> 'quantity')::numeric not between 0 and 99999 or (line ->> 'price')::numeric not between 0 and 99999999 then return false; end if;
    if (line ->> 'price')::numeric <> round((line ->> 'price')::numeric, 2) or (line ->> 'quantity')::numeric <> round((line ->> 'quantity')::numeric, 2) then
      return false;
    end if;
    if is_final and (trim(line ->> 'name') = '' or (line ->> 'quantity')::numeric = 0) then return false; end if;
  end loop;
  return true;
end;
$$;

-- Each line rounds to the penny before it is added up, as it reads on paper.
create function invoices.total_of(lines jsonb) returns numeric
language sql immutable set search_path = '' as $$
  select coalesce(sum(round((line ->> 'quantity')::numeric * (line ->> 'price')::numeric, 2)), 0) from jsonb_array_elements(lines) line;
$$;

create table invoices.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (code ~ '^[A-Z]{2}[0-9]{4}$'),
  status text not null default 'draft' check (status in ('draft', 'pending', 'paid')),
  created_on date not null,
  terms smallint not null check (terms in (1, 7, 14, 30)),
  due_on date not null generated always as (created_on + terms::integer) stored,
  description text not null default '' check (char_length(description) <= 200),
  currency text not null default 'GBP' check (currency in ('GBP', 'USD', 'EUR', 'EGP', 'SAR', 'AED')),
  sender_street text not null default '' check (char_length(sender_street) <= 120),
  sender_city text not null default '' check (char_length(sender_city) <= 80),
  sender_post_code text not null default '' check (char_length(sender_post_code) <= 20),
  sender_country text not null default '' check (char_length(sender_country) <= 80),
  client_name text not null default '' check (char_length(client_name) <= 120),
  client_email text not null default '' check (char_length(client_email) <= 254),
  client_street text not null default '' check (char_length(client_street) <= 120),
  client_city text not null default '' check (char_length(client_city) <= 80),
  client_post_code text not null default '' check (char_length(client_post_code) <= 20),
  client_country text not null default '' check (char_length(client_country) <= 80),
  items jsonb not null default '[]',
  total numeric(14, 2) not null generated always as (invoices.total_of(items)) stored,
  created_at timestamptz not null default now(),
  constraint lines_are_valid check (invoices.lines_ok(items, status <> 'draft')),
  -- Only a draft may have gaps.
  constraint sent_is_complete check (
    status = 'draft' or (
      trim(description) <> '' and trim(sender_street) <> '' and trim(sender_city) <> '' and trim(sender_post_code) <> '' and trim(sender_country) <> ''
      and trim(client_name) <> '' and client_email like '%_@_%._%' and trim(client_street) <> '' and trim(client_city) <> ''
      and trim(client_post_code) <> '' and trim(client_country) <> ''
    )
  ),
  unique (user_id, code)
);
create index invoices_user_id_created_on_idx on invoices.invoices (user_id, created_on desc);

alter table invoices.invoices enable row level security;

grant select, delete on invoices.invoices to authenticated;
grant insert (id, code, status, created_on, terms, description, currency, sender_street, sender_city, sender_post_code, sender_country, client_name,
  client_email, client_street, client_city, client_post_code, client_country, items) on invoices.invoices to authenticated;
grant update (status, created_on, terms, description, currency, sender_street, sender_city, sender_post_code, sender_country, client_name,
  client_email, client_street, client_city, client_post_code, client_country, items) on invoices.invoices to authenticated;

create policy "People see their own invoices" on invoices.invoices for select to authenticated using (user_id = (select auth.uid()));
create policy "People add their own invoices" on invoices.invoices for insert to authenticated
  with check (user_id = (select auth.uid()) and status <> 'paid');
-- A paid invoice is settled: it can be deleted, not rewritten.
create policy "People change their own unpaid invoices" on invoices.invoices for update to authenticated
  using (user_id = (select auth.uid()) and status <> 'paid') with check (user_id = (select auth.uid()));
create policy "People delete their own invoices" on invoices.invoices for delete to authenticated using (user_id = (select auth.uid()));

-- What was sent can't go back to being a draft, and one account can't fill the shared database.
create function invoices.guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from invoices.invoices i where i.user_id = new.user_id) >= 500 then raise exception 'too_many' using errcode = 'P0001'; end if;
  elsif old.status = 'pending' and new.status = 'draft' then
    raise exception 'already_sent' using errcode = 'P0001';
  elsif old.status = 'draft' and new.status = 'paid' then
    raise exception 'not_sent' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger invoices_guard before insert or update on invoices.invoices for each row execute function invoices.guard();

revoke execute on all functions in schema invoices from public;
grant execute on function invoices.lines_ok, invoices.total_of to authenticated;
