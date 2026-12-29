-- The whole of a small business's money: clients, quotes, invoices and credit notes, what was paid, what was spent, the
-- hours worked, and a page for each client to read, sign and answer without an account. In its own schema, beside the
-- first version's, whose invoices are carried over at the end.
create schema if not exists billing;
grant usage on schema billing to anon, authenticated, service_role;

-- ---------------------------------------------------------------- sums
-- Lines are { name, quantity, price, tax }, tax being a percentage.
create function billing.lines_ok(lines jsonb, is_final boolean) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  line jsonb;
  key text;
begin
  if jsonb_typeof(lines) <> 'array' or jsonb_array_length(lines) > 100 then return false; end if;
  if is_final and jsonb_array_length(lines) = 0 then return false; end if;
  for line in select * from jsonb_array_elements(lines) loop
    if jsonb_typeof(line) <> 'object' or line - 'name' - 'quantity' - 'price' - 'tax' <> '{}'::jsonb then return false; end if;
    if jsonb_typeof(line -> 'name') is distinct from 'string' or char_length(line ->> 'name') > 200 then return false; end if;
    foreach key in array array['quantity', 'price', 'tax'] loop
      if jsonb_typeof(line -> key) is distinct from 'number' or (line ->> key)::numeric <> round((line ->> key)::numeric, 2) then return false; end if;
    end loop;
    if (line ->> 'quantity')::numeric not between 0 and 99999 or (line ->> 'price')::numeric not between -99999999 and 99999999
      or (line ->> 'tax')::numeric not between 0 and 100 then return false; end if;
    if is_final and (btrim(line ->> 'name') = '' or (line ->> 'quantity')::numeric = 0) then return false; end if;
  end loop;
  return true;
end;
$$;

-- What the lines come to: before anything, the discount, the tax, and what there is to pay. Each line is rounded before
-- it is added up, as it reads on paper; a discount comes off every line in proportion, before its tax.
create function billing.sums(lines jsonb, discount jsonb) returns numeric[]
language plpgsql immutable set search_path = '' as $$
declare
  sub numeric := 0;
  off numeric := 0;
  tax numeric := 0;
  line jsonb;
  amount numeric;
begin
  select coalesce(sum(round((l ->> 'quantity')::numeric * (l ->> 'price')::numeric, 2)), 0) into sub from jsonb_array_elements(lines) l;
  if discount is not null and sub > 0 then
    off := case discount ->> 'kind' when 'percent' then round(sub * (discount ->> 'value')::numeric / 100, 2) else least((discount ->> 'value')::numeric, sub) end;
  end if;
  for line in select * from jsonb_array_elements(lines) loop
    amount := round((line ->> 'quantity')::numeric * (line ->> 'price')::numeric, 2);
    if sub <> 0 then tax := tax + round((amount - off * amount / sub) * (line ->> 'tax')::numeric / 100, 2); end if;
  end loop;
  return array[sub, off, tax, sub - off + tax];
end;
$$;

create function billing.discount_ok(d jsonb) returns boolean language sql immutable set search_path = '' as $$
  select d is null or (jsonb_typeof(d) = 'object' and d - 'kind' - 'value' = '{}'::jsonb and jsonb_typeof(d -> 'value') = 'number'
    and case d ->> 'kind' when 'percent' then (d ->> 'value')::numeric between 0 and 100 when 'amount' then (d ->> 'value')::numeric between 0 and 99999999 else false end);
$$;
-- Who a document is from, or to: short texts and nothing else.
create function billing.party_ok(p jsonb) returns boolean language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) <> 'object' then false else not exists (
    select 1 from jsonb_each(p) x where x.key not in ('name', 'email', 'phone', 'street', 'city', 'postCode', 'country', 'taxId', 'bank')
      or jsonb_typeof(x.value) <> 'string' or char_length(x.value #>> '{}') > 300) end;
$$;
-- Parts to pay on their own days: { on, share }, the shares making a hundred.
create function billing.instalments_ok(p jsonb) returns boolean language sql immutable set search_path = '' as $$
  select p is null or case when jsonb_typeof(p) <> 'array' or jsonb_array_length(p) not between 2 and 12 then false else
    not exists (select 1 from jsonb_array_elements(p) x where x - 'on' - 'share' <> '{}'::jsonb or (x ->> 'on') !~ '^\d{4}-\d{2}-\d{2}$' or (x ->> 'on') is null
      or jsonb_typeof(x -> 'share') is distinct from 'number' or (x ->> 'share')::numeric <= 0)
    and (select sum((x ->> 'share')::numeric) from jsonb_array_elements(p) x) = 100 end;
$$;

create domain billing.currency as text check (value in ('GBP', 'USD', 'EUR', 'EGP', 'SAR', 'AED'));
create domain billing.money as numeric(14, 2);

-- ---------------------------------------------------------------- tables
create table billing.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  sender jsonb not null default '{}' check (billing.party_ok(sender)),
  -- A small picture, as a data address: it travels with the document and needs no other request.
  logo text not null default '' check (logo = '' or (logo ~ '^data:image/(png|webp|jpeg);base64,' and char_length(logo) <= 90000)),
  color text not null default '#7c5dfa' check (color ~ '^#[0-9a-f]{6}$'),
  paper text not null default 'classic' check (paper in ('classic', 'band', 'ledger')),
  currency billing.currency not null default 'GBP',
  -- How much of the home currency one of each is worth.
  rates jsonb not null default '{}' check (jsonb_typeof(rates) = 'object' and pg_column_size(rates) < 1000),
  tax numeric(5, 2) not null default 0 check (tax between 0 and 100),
  terms smallint not null default 30 check (terms between 0 and 365),
  notes text not null default '' check (char_length(notes) <= 2000),
  numbering text not null default 'letters' check (numbering in ('letters', 'year')),
  next_numbers jsonb not null default '{}' check (jsonb_typeof(next_numbers) = 'object' and pg_column_size(next_numbers) < 2000),
  late_fee numeric(5, 2) not null default 0 check (late_fee between 0 and 30)
);

create table billing.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text not null default '' check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 40),
  street text not null default '' check (char_length(street) <= 120),
  city text not null default '' check (char_length(city) <= 80),
  post_code text not null default '' check (char_length(post_code) <= 20),
  country text not null default '' check (char_length(country) <= 80),
  tax_id text not null default '' check (char_length(tax_id) <= 40),
  currency billing.currency not null default 'GBP',
  language text not null default 'en' check (language in ('en', 'ar')),
  note text not null default '' check (char_length(note) <= 2000),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index clients_user on billing.clients (user_id, name);

create table billing.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  price billing.money not null default 0 check (price between -99999999 and 99999999),
  tax numeric(5, 2) not null default 0 check (tax between 0 and 100),
  created_at timestamptz not null default now()
);
create index products_user on billing.products (user_id, name);

create table billing.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  client_id uuid,
  template jsonb not null check (jsonb_typeof(template) = 'object' and pg_column_size(template) < 40000),
  every text not null check (every in ('week', 'month', 'quarter', 'year')),
  -- The day of the month it was meant for: a bill of the 31st comes back to the 31st after February.
  anchor smallint not null default 1 check (anchor between 1 and 31),
  next_on date not null,
  until_on date,
  is_on boolean not null default true,
  -- Ready to go out as it is made, or a draft to look over.
  is_sent boolean not null default false,
  made int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (client_id, user_id) references billing.clients (id, user_id) on delete set null (client_id)
);
create index schedules_user on billing.schedules (user_id, next_on);
create index schedules_client on billing.schedules (client_id, user_id);

create table billing.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null default 'invoice' check (kind in ('invoice', 'quote', 'credit')),
  code text not null default '' check (char_length(code) <= 24),
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'void')),
  client_id uuid,
  -- As they were on the day: a client who moves doesn't rewrite what they were sent.
  client jsonb not null default '{}' check (billing.party_ok(client)),
  sender jsonb not null default '{}' check (billing.party_ok(sender)),
  created_on date not null,
  due_on date not null check (due_on >= created_on),
  description text not null default '' check (char_length(description) <= 200),
  currency billing.currency not null default 'GBP',
  rate numeric(16, 6) not null default 1 check (rate > 0),
  items jsonb not null default '[]',
  discount jsonb check (billing.discount_ok(discount)),
  notes text not null default '' check (char_length(notes) <= 2000),
  instalments jsonb check (billing.instalments_ok(instalments)),
  language text not null default 'en' check (language in ('en', 'ar')),
  -- The end of the address a client opens it at.
  token text not null default encode(extensions.gen_random_bytes(16), 'hex') unique,
  -- The quote an invoice came from, or the invoice a credit note is for.
  source_id uuid,
  schedule_id uuid,
  schedule_on date,
  answer jsonb check (pg_column_size(answer) < 20000),
  sub billing.money not null generated always as ((billing.sums(items, discount))[1]) stored,
  off billing.money not null generated always as ((billing.sums(items, discount))[2]) stored,
  tax billing.money not null generated always as ((billing.sums(items, discount))[3]) stored,
  total billing.money not null generated always as ((billing.sums(items, discount))[4]) stored,
  paid billing.money not null default 0,
  sent_at timestamptz,
  viewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint lines_are_valid check (billing.lines_ok(items, status <> 'draft')),
  constraint sent_is_complete check (status = 'draft' or (coalesce(btrim(client ->> 'name'), '') <> '' and total >= 0)),
  unique (user_id, kind, code),
  unique (id, user_id),
  -- However many windows are open, one bill for one date.
  unique (schedule_id, schedule_on),
  foreign key (client_id, user_id) references billing.clients (id, user_id) on delete set null (client_id),
  foreign key (source_id, user_id) references billing.documents (id, user_id) on delete set null (source_id),
  foreign key (schedule_id, user_id) references billing.schedules (id, user_id) on delete set null (schedule_id)
);
create index documents_user on billing.documents (user_id, created_on desc);
create index documents_client on billing.documents (client_id, user_id);
create index documents_source on billing.documents (source_id, user_id);
create index documents_schedule on billing.documents (schedule_id, user_id);

create table billing.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  document_id uuid not null,
  paid_on date not null,
  amount billing.money not null check (amount > 0),
  method text not null default 'transfer' check (method in ('transfer', 'card', 'cash', 'cheque', 'wallet', 'credit')),
  reference text not null default '' check (char_length(reference) <= 120),
  -- The credit note it was settled with.
  credit_id uuid,
  created_at timestamptz not null default now(),
  foreign key (document_id, user_id) references billing.documents (id, user_id) on delete cascade,
  foreign key (credit_id, user_id) references billing.documents (id, user_id) on delete cascade
);
create index payments_document on billing.payments (document_id, user_id);
create index payments_credit on billing.payments (credit_id, user_id);
create index payments_user on billing.payments (user_id, paid_on desc);

create table billing.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  client_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  rate billing.money not null default 0 check (rate between 0 and 99999999),
  currency billing.currency not null default 'GBP',
  color smallint not null default 0 check (color between 0 and 5),
  budget_hours numeric(8, 2) check (budget_hours > 0),
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (client_id, user_id) references billing.clients (id, user_id) on delete set null (client_id)
);
create index projects_user on billing.projects (user_id);
create index projects_client on billing.projects (client_id, user_id);

create table billing.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid not null,
  note text not null default '' check (char_length(note) <= 200),
  worked_on date not null,
  minutes int not null default 0 check (minutes between 0 and 1440),
  -- Only while the clock is running.
  started_at timestamptz,
  document_id uuid,
  created_at timestamptz not null default now(),
  foreign key (project_id, user_id) references billing.projects (id, user_id) on delete cascade,
  foreign key (document_id, user_id) references billing.documents (id, user_id) on delete set null (document_id)
);
create unique index entries_one_clock on billing.entries (user_id) where started_at is not null;
create index entries_user on billing.entries (user_id, worked_on desc);
create index entries_project on billing.entries (project_id, user_id);
create index entries_document on billing.entries (document_id, user_id);

create table billing.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  spent_on date not null,
  vendor text not null check (char_length(btrim(vendor)) between 1 and 120),
  category text not null default 'other' check (category in ('software', 'equipment', 'travel', 'office', 'people', 'marketing', 'fees', 'other')),
  amount billing.money not null check (amount > 0),
  -- The part of it that was tax, to claim back.
  tax billing.money not null default 0 check (tax >= 0 and tax <= amount),
  currency billing.currency not null default 'GBP',
  rate numeric(16, 6) not null default 1 check (rate > 0),
  note text not null default '' check (char_length(note) <= 300),
  client_id uuid,
  is_billable boolean not null default false,
  document_id uuid,
  created_at timestamptz not null default now(),
  foreign key (client_id, user_id) references billing.clients (id, user_id) on delete set null (client_id),
  foreign key (document_id, user_id) references billing.documents (id, user_id) on delete set null (document_id)
);
create index expenses_user on billing.expenses (user_id, spent_on desc);
create index expenses_client on billing.expenses (client_id, user_id);
create index expenses_document on billing.expenses (document_id, user_id);

create table billing.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  document_id uuid not null,
  what text not null check (what in ('created', 'sent', 'viewed', 'accepted', 'declined', 'paid', 'reminded', 'said_paid', 'asked', 'voided', 'edited')),
  detail jsonb not null default '{}' check (pg_column_size(detail) < 4000),
  is_theirs boolean not null default false,
  is_seen boolean not null default true,
  at timestamptz not null default now(),
  foreign key (document_id, user_id) references billing.documents (id, user_id) on delete cascade
);
create index events_user on billing.events (user_id, id desc);
create index events_document on billing.events (document_id, user_id);

-- ---------------------------------------------------------------- rules
create function billing.note(doc billing.documents, what text, detail jsonb default '{}', is_theirs boolean default false) returns void
language sql security definer set search_path = '' as $$
  insert into billing.events (user_id, document_id, what, detail, is_theirs, is_seen) values (doc.user_id, doc.id, note.what, note.detail, note.is_theirs, not note.is_theirs);
$$;

-- "RT3080" as the design has it, or "2027-0014": one after another with none left out, as a tax office wants them.
create function billing.next_code(who uuid, what text, on_day date) returns text
language plpgsql security definer set search_path = '' as $$
declare
  style text;
  slot text := what || to_char(on_day, 'YYYY');
  number int;
  made text;
begin
  insert into billing.settings (user_id) values (who) on conflict do nothing;
  select numbering into style from billing.settings where user_id = who for update;
  if style = 'year' then
    loop
      update billing.settings s set next_numbers = s.next_numbers || jsonb_build_object(slot, coalesce((s.next_numbers ->> slot)::int, 1) + 1)
        where user_id = who returning (s.next_numbers ->> slot)::int - 1 into number;
      made := case what when 'quote' then 'Q-' when 'credit' then 'CN-' else '' end || to_char(on_day, 'YYYY') || '-' || lpad(number::text, 4, '0');
      exit when not exists (select 1 from billing.documents d where d.user_id = who and d.kind = what and d.code = made);
    end loop;
    return made;
  end if;
  loop
    made := chr(65 + floor(random() * 26)::int) || chr(65 + floor(random() * 26)::int) || lpad(floor(random() * 10000)::int::text, 4, '0');
    exit when not exists (select 1 from billing.documents d where d.user_id = who and d.code = made);
  end loop;
  return made;
end;
$$;

create function billing.guard_document() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  has_paid numeric;
begin
  if tg_op = 'INSERT' then
    if (select count(*) from billing.documents d where d.user_id = new.user_id) >= 2000 then raise exception 'too_many' using errcode = 'P0001'; end if;
    new.paid := 0;
    new.viewed_at := null;
    new.answer := null;
    if new.status not in ('draft', 'sent') then raise exception 'not_sent' using errcode = 'P0001'; end if;
    if new.code = '' then new.code := billing.next_code(new.user_id, new.kind, new.created_on); end if;
  else
    -- What the database keeps itself is only changed by the database.
    if current_setting('billing.inside', true) is distinct from 'yes' then
      new.paid := old.paid;
      new.viewed_at := old.viewed_at;
      new.answer := old.answer;
      new.token := old.token;
    end if;
    new.kind := old.kind;
    if new.code <> old.code and old.status <> 'draft' then raise exception 'already_sent' using errcode = 'P0001'; end if;
    if new.status = 'draft' and old.status <> 'draft' then raise exception 'already_sent' using errcode = 'P0001'; end if;
    if new.status in ('accepted', 'declined') and new.kind <> 'quote' then raise exception 'not_a_quote' using errcode = 'P0001'; end if;
    if old.status = 'void' and new.status <> 'void' then raise exception 'is_void' using errcode = 'P0001'; end if;
    if new.status = 'void' and old.status = 'draft' then raise exception 'not_sent' using errcode = 'P0001'; end if;
    if new.status = 'void' and old.paid > 0 then raise exception 'has_payments' using errcode = 'P0001'; end if;
    -- Settled is settled: nothing it says may change, and an open one can't fall below what has come in.
    if old.paid > 0 and old.paid >= old.total and (new.items, new.discount, new.client, new.sender, new.created_on, new.due_on, new.currency)
      is distinct from (old.items, old.discount, old.client, old.sender, old.created_on, old.due_on, old.currency) then
      raise exception 'is_paid' using errcode = 'P0001';
    end if;
    if new.paid > (billing.sums(new.items, new.discount))[4] then raise exception 'below_paid' using errcode = 'P0001'; end if;
    if old.paid > 0 and new.currency <> old.currency then raise exception 'has_payments' using errcode = 'P0001'; end if;
  end if;
  if new.status = 'sent' and new.sent_at is null then new.sent_at := now(); end if;
  return new;
end;
$$;
create trigger documents_guard before insert or update on billing.documents for each row execute function billing.guard_document();

create function billing.log_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform billing.note(new, 'created');
    if new.status = 'sent' then perform billing.note(new, 'sent'); end if;
  elsif new.status <> old.status and new.status in ('sent', 'void') then
    perform billing.note(new, case new.status when 'void' then 'voided' else 'sent' end);
  elsif old.status <> 'draft' and (new.items, new.discount, new.due_on, new.client, new.description) is distinct from (old.items, old.discount, old.due_on, old.client, old.description) then
    perform billing.note(new, 'edited', case when new.total <> old.total then jsonb_build_object('from', old.total, 'to', new.total) else '{}' end);
  end if;
  return null;
end;
$$;
create trigger documents_log after insert or update on billing.documents for each row execute function billing.log_document();

-- A number that has gone out can't vanish from the books once money has met it.
create function billing.guard_removal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- The account is going, and everything with it.
  if not exists (select 1 from auth.users u where u.id = old.user_id) then return old; end if;
  if old.paid > 0 then raise exception 'has_payments' using errcode = 'P0001'; end if;
  return old;
end;
$$;
create trigger documents_removal before delete on billing.documents for each row execute function billing.guard_removal();

create function billing.count_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  doc billing.documents;
  target uuid := case when tg_op = 'DELETE' then old.document_id else new.document_id end;
  sum_ numeric;
begin
  -- One at a time: two payments of the last pound can't both be taken.
  select * into doc from billing.documents where id = target for update;
  if not found then return null; end if;
  select coalesce(sum(amount), 0) into sum_ from billing.payments where document_id = target;
  if tg_op <> 'DELETE' then
    if doc.kind <> 'invoice' or doc.status <> 'sent' then raise exception 'not_open' using errcode = 'P0001'; end if;
    if sum_ > doc.total then raise exception 'too_much' using errcode = 'P0001'; end if;
    if new.credit_id is not null and not exists (
      select 1 from billing.documents c where c.id = new.credit_id and c.kind = 'credit' and c.status = 'sent' and c.source_id = target
        and (select coalesce(sum(p.amount), 0) from billing.payments p where p.credit_id = c.id) <= c.total
    ) then raise exception 'not_a_credit' using errcode = 'P0001'; end if;
  end if;
  perform set_config('billing.inside', 'yes', true);
  update billing.documents set paid = sum_ where id = target;
  perform set_config('billing.inside', '', true);
  if tg_op = 'INSERT' then perform billing.note(doc, 'paid', jsonb_build_object('amount', new.amount, 'method', new.method)); end if;
  return null;
end;
$$;
create trigger payments_count after insert or update or delete on billing.payments for each row execute function billing.count_payment();

-- One account can't fill the shared database.
create function billing.guard_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  has int;
begin
  execute format('select count(*) from billing.%I where user_id = $1', tg_table_name) into has using new.user_id;
  if has >= tg_argv[0]::int then raise exception 'too_many' using errcode = 'P0001'; end if;
  return new;
end;
$$;
create trigger clients_guard before insert on billing.clients for each row execute function billing.guard_count('1000');
create trigger products_guard before insert on billing.products for each row execute function billing.guard_count('500');
create trigger payments_guard before insert on billing.payments for each row execute function billing.guard_count('5000');
create trigger projects_guard before insert on billing.projects for each row execute function billing.guard_count('200');
create trigger entries_guard before insert on billing.entries for each row execute function billing.guard_count('10000');
create trigger expenses_guard before insert on billing.expenses for each row execute function billing.guard_count('5000');
create trigger schedules_guard before insert on billing.schedules for each row execute function billing.guard_count('200');

-- ---------------------------------------------------------------- who may do what
do $$
declare
  t text;
begin
  foreach t in array array['settings', 'clients', 'products', 'schedules', 'documents', 'payments', 'projects', 'entries', 'expenses', 'events'] loop
    execute format('alter table billing.%I enable row level security', t);
    execute format('create policy "People see their own" on billing.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('grant select on billing.%I to authenticated', t);
    if t <> 'events' then
      execute format('create policy "People add their own" on billing.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
      execute format('create policy "People change their own" on billing.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
      execute format('create policy "People delete their own" on billing.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
      execute format('grant insert, update, delete on billing.%I to authenticated', t);
    end if;
  end loop;
end;
$$;

-- What I did, or what I have read, on one of my documents.
create function billing.mark(document uuid, what text, detail jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare
  doc billing.documents;
begin
  select * into doc from billing.documents where id = document and user_id = auth.uid();
  if not found or mark.what <> 'reminded' then raise exception 'not_yours' using errcode = 'insufficient_privilege'; end if;
  perform billing.note(doc, mark.what, mark.detail);
end;
$$;
create function billing.see_events() returns void
language sql security definer set search_path = '' as $$
  update billing.events set is_seen = true where user_id = auth.uid() and not is_seen;
$$;

-- ---------------------------------------------------------------- bills that make themselves
create function billing.step(day date, every text, anchor int) returns date
language sql immutable set search_path = '' as $$
  select case every when 'week' then day + 7 else (
    with first as (select (date_trunc('month', day) + case every when 'month' then interval '1 month' when 'quarter' then interval '3 months' else interval '1 year' end)::date as d)
    select d + least(anchor, extract(day from (d + interval '1 month - 1 day'))::int) - 1 from first) end;
$$;

-- Makes every bill that has come due, for one person or, by the nightly job, for everyone.
create function billing.make_due(who uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  plan billing.schedules;
  day date;
  all_made int := 0;
  so_far int;
  terms int;
begin
  for plan in select * from billing.schedules s where s.is_on and s.next_on <= current_date and (who is null or s.user_id = who) for update skip locked loop
    day := plan.next_on;
    so_far := plan.made;
    terms := coalesce((plan.template ->> 'terms')::int, 30);
    -- At most a year of them at once, for someone who was long away.
    for i in 1..53 loop
      exit when day > current_date or (plan.until_on is not null and day > plan.until_on);
      insert into billing.documents (user_id, kind, status, client_id, client, sender, created_on, due_on, description, currency, rate, items, discount, notes, language, schedule_id, schedule_on)
      values (plan.user_id, 'invoice', case when plan.is_sent then 'sent' else 'draft' end, plan.client_id, plan.template -> 'client', plan.template -> 'sender', day, day + terms,
        coalesce(plan.template ->> 'description', ''), coalesce(plan.template ->> 'currency', 'GBP'), coalesce((plan.template ->> 'rate')::numeric, 1),
        plan.template -> 'items', nullif(plan.template -> 'discount', 'null'::jsonb), coalesce(plan.template ->> 'notes', ''), coalesce(plan.template ->> 'language', 'en'), plan.id, day)
      on conflict (schedule_id, schedule_on) do nothing;
      so_far := so_far + 1;
      all_made := all_made + 1;
      day := billing.step(day, plan.every, plan.anchor);
    end loop;
    update billing.schedules set next_on = day, made = so_far, is_on = (until_on is null or day <= until_on) where id = plan.id;
  end loop;
  return all_made;
end;
$$;
create function billing.make_mine() returns int language sql security definer set search_path = '' as $$ select billing.make_due(auth.uid()) where auth.uid() is not null; $$;

-- ---------------------------------------------------------------- the client's page: no account, only the address
create function billing.by_token(token text) returns billing.documents
language sql stable security definer set search_path = '' as $$
  select d.* from billing.documents d where d.token = by_token.token and d.status <> 'draft';
$$;

create function billing.open_document(token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  doc billing.documents := billing.by_token(token);
begin
  if doc.id is null then return null; end if;
  -- The owner looking at it is not the client looking at it; and an hour's looking is one look.
  if doc.user_id is distinct from auth.uid() and (doc.viewed_at is null or doc.viewed_at < now() - interval '1 hour') then
    perform set_config('billing.inside', 'yes', true);
    update billing.documents set viewed_at = now() where id = doc.id;
    perform set_config('billing.inside', '', true);
    perform billing.note(doc, 'viewed', '{}', true);
  end if;
  return jsonb_build_object(
    'document', to_jsonb(doc) - 'user_id' - 'client_id' - 'schedule_id' - 'schedule_on' - 'source_id' - 'rate',
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('paid_on', p.paid_on, 'amount', p.amount, 'method', p.method) order by p.paid_on), '[]') from billing.payments p where p.document_id = doc.id),
    'look', (select jsonb_build_object('logo', s.logo, 'color', s.color, 'paper', s.paper) from billing.settings s where s.user_id = doc.user_id),
    'said', (select coalesce(jsonb_agg(jsonb_build_object('what', e.what, 'detail', e.detail, 'at', e.at) order by e.id), '[]') from billing.events e where e.document_id = doc.id and e.is_theirs and e.what in ('asked', 'said_paid'))
  );
end;
$$;

create function billing.answer_document(token text, is_yes boolean, name text, signature text, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  doc billing.documents := billing.by_token(token);
begin
  if doc.id is null or doc.kind <> 'quote' then raise exception 'not_here' using errcode = 'P0001'; end if;
  if doc.status <> 'sent' then raise exception 'answered' using errcode = 'P0001'; end if;
  if doc.due_on < current_date - 1 then raise exception 'expired' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(name, ''))) not between 1 and 120 or (is_yes and (char_length(coalesce(signature, '')) not between 10 and 12000 or signature !~ '^[ML0-9 .-]+$')) then
    raise exception 'not_signed' using errcode = 'P0001';
  end if;
  perform set_config('billing.inside', 'yes', true);
  update billing.documents set status = case when is_yes then 'accepted' else 'declined' end,
    answer = jsonb_build_object('isYes', is_yes, 'name', btrim(name), 'signature', case when is_yes then signature else '' end, 'reason', left(coalesce(reason, ''), 500), 'at', now())
    where id = doc.id and status = 'sent';
  perform set_config('billing.inside', '', true);
  perform billing.note(doc, case when is_yes then 'accepted' else 'declined' end, jsonb_build_object('name', btrim(name), 'reason', left(coalesce(reason, ''), 500)), true);
end;
$$;

-- "I've sent the money", or a question. Neither changes the books: only their owner does.
create function billing.tell_owner(token text, what text, body text, amount numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  doc billing.documents := billing.by_token(token);
begin
  if doc.id is null or what not in ('asked', 'said_paid') then raise exception 'not_here' using errcode = 'P0001'; end if;
  if (select count(*) from billing.events e where e.document_id = doc.id and e.is_theirs and e.at > now() - interval '1 day') >= 20 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  if what = 'asked' and char_length(btrim(coalesce(body, ''))) = 0 then raise exception 'empty' using errcode = 'P0001'; end if;
  if what = 'said_paid' and (amount is null or amount <= 0 or amount > 99999999) then raise exception 'empty' using errcode = 'P0001'; end if;
  perform billing.note(doc, what, jsonb_strip_nulls(jsonb_build_object('body', left(btrim(coalesce(body, '')), 1000), 'amount', round(amount, 2))), true);
end;
$$;

revoke execute on all functions in schema billing from public;
grant execute on function billing.lines_ok, billing.sums, billing.discount_ok, billing.party_ok, billing.instalments_ok, billing.mark, billing.see_events, billing.make_mine to authenticated;
grant execute on function billing.open_document, billing.answer_document, billing.tell_owner to anon, authenticated;

-- ---------------------------------------------------------------- the first version's invoices, carried over
insert into billing.clients (user_id, name, email, street, city, post_code, country, currency)
  select distinct on (i.user_id, lower(btrim(i.client_name))) i.user_id, btrim(i.client_name), i.client_email, i.client_street, i.client_city, i.client_post_code, i.client_country, i.currency
  from invoices.invoices i where btrim(i.client_name) <> '' order by i.user_id, lower(btrim(i.client_name)), i.created_at desc;
insert into billing.documents (id, user_id, code, status, client_id, client, sender, created_on, due_on, description, currency, items, created_at)
  select i.id, i.user_id, i.code, case i.status when 'draft' then 'draft' else 'sent' end,
    (select c.id from billing.clients c where c.user_id = i.user_id and lower(c.name) = lower(btrim(i.client_name))),
    jsonb_build_object('name', i.client_name, 'email', i.client_email, 'street', i.client_street, 'city', i.client_city, 'postCode', i.client_post_code, 'country', i.client_country),
    jsonb_build_object('street', i.sender_street, 'city', i.sender_city, 'postCode', i.sender_post_code, 'country', i.sender_country),
    i.created_on, i.due_on, i.description, i.currency,
    (select coalesce(jsonb_agg(l || '{"tax": 0}'::jsonb), '[]') from jsonb_array_elements(i.items) l), i.created_at
  from invoices.invoices i;
insert into billing.payments (user_id, document_id, paid_on, amount)
  select i.user_id, i.id, i.due_on, i.total from invoices.invoices i where i.status = 'paid' and i.total > 0;

-- The nightly job, where the project has one to give. Without it, bills are made when their owner looks.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('billing-make-due', '10 0 * * *', 'select billing.make_due(null)');
  end if;
end;
$$;
