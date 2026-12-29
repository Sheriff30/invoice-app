import type { Book, BookStore, PortalStore, Settings, SharedDoc, TableName, Tables } from '@app-types';
import { EMPTY_SETTINGS, TABLES } from '@constants';

// Loaded once someone signs in, or opens a document that was shared with them: a visitor trying the app never downloads it.
const connect = async () => (await import('@api/config/SupabaseClient')).supabase;

const PAGE = 1000;
/** Columns with JSON inside keep their insides as they are. */
const toCamel = (name: string) => name.replaceAll(/_(\w)/g, (_, letter: string) => letter.toUpperCase());
const toSnake = (name: string) => name.replaceAll(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const rename = (row: object, change: (name: string) => string) =>
  Object.fromEntries(Object.entries(row).map(([name, value]) => [change(name), value as unknown]));
const fromRow = <T>(row: object) => rename(row, toCamel) as T;

/** Kept by the database: computed columns, and what only it may change. */
const ITS_OWN = new Set(['userId', 'createdAt', 'sub', 'off', 'tax', 'total', 'paid', 'token', 'viewedAt', 'answer', 'sentAt', 'made']);
const toRow = (table: TableName, row: object) =>
  Object.fromEntries(
    Object.entries(row)
      // `tax` is computed on a document and plain on a product or an expense.
      .filter(([name]) => !ITS_OWN.has(name) || (name === 'tax' && table !== 'documents'))
      .map(([name, value]) => [toSnake(name), value as unknown]),
  );

const ORDER: Record<TableName | 'events', string> = {
  clients: 'name',
  products: 'name',
  documents: 'created_on',
  payments: 'paid_on',
  schedules: 'next_on',
  projects: 'created_at',
  entries: 'worked_on',
  expenses: 'spent_on',
  events: 'id',
};
const isNewestFirst = (table: TableName | 'events') => !['clients', 'products', 'projects', 'schedules'].includes(table);

/** All of a table, however many pages it takes. */
async function readAll<T>(table: TableName | 'events', most = Infinity): Promise<T[]> {
  const supabase = await connect();
  const rows: T[] = [];
  for (let from = 0; from < most; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select()
      .order(ORDER[table], { ascending: !isNewestFirst(table) })
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data.map((row) => fromRow<T>(row)));
    if (data.length < PAGE) break;
  }
  return rows;
}

/** The signed-in person's books. The database adds up, numbers and guards them, and shows nobody anyone else's. */
export const accountBooks: BookStore = {
  async read() {
    const supabase = await connect();
    // Bills that have come due are made first, so they are in what is read. If that fails, the rest still opens.
    await supabase.rpc('make_mine');
    const [settings, events, ...tables] = await Promise.all([
      supabase.from('settings').select().maybeSingle(),
      readAll<Book['events'][number]>('events', PAGE),
      ...TABLES.map((table) => readAll(table)),
    ]);
    if (settings.error) throw settings.error;
    return {
      settings: { ...EMPTY_SETTINGS, ...(settings.data && fromRow<Settings>(settings.data)) },
      events,
      ...(Object.fromEntries(TABLES.map((table, index) => [table, tables[index]])) as unknown as Lists),
    };
  },

  async save(table, row) {
    const supabase = await connect();
    const values = toRow(table, row) as never;
    const isOld = 'id' in row && !!row.id && 'createdAt' in row;
    const rows = supabase.from(table as 'clients');
    const query = isOld ? rows.update(values).eq('id', row.id as string) : rows.insert(values);
    const { data, error } = await query.select().single();
    if (error) throw error;
    return fromRow<Tables[typeof table]>(data);
  },

  async remove(table, id) {
    const supabase = await connect();
    // Any of the tables will do for the compiler: they all have an id.
    const { error } = await supabase
      .from(table as 'clients')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },

  async saveSettings(settings) {
    const { nextNumbers: _, ...rest } = settings;
    const supabase = await connect();
    const { data } = await supabase.auth.getUser();
    const { error } = await supabase.from('settings').upsert({ ...rename(rest, toSnake), user_id: data.user?.id } as never);
    if (error) throw error;
  },

  async remind(document, detail) {
    const { error } = await (await connect()).rpc('mark', { document, what: 'reminded', detail });
    if (error) throw error;
  },

  async seeEvents() {
    const { error } = await (await connect()).rpc('see_events');
    if (error) throw error;
  },
};
type Lists = { [K in TableName]: Tables[K][] };

/** A client's side of a document: the address is all they have, and all they need. */
export const accountPortal: PortalStore = {
  async open(token) {
    const { data, error } = await (await connect()).rpc('open_document', { token });
    if (error) throw error;
    if (!data) return null;
    const shared = data as unknown as Record<keyof SharedDoc, object> & {
      payments: object[];
      look: SharedDoc['look'];
      said: SharedDoc['said'];
    };
    return {
      document: fromRow<SharedDoc['document']>(shared.document),
      payments: shared.payments.map((payment) => fromRow<SharedDoc['payments'][number]>(payment)),
      look: shared.look ?? EMPTY_SETTINGS,
      said: shared.said,
    };
  },
  async answer(token, { isYes, name, signature, reason }) {
    const { error } = await (await connect()).rpc('answer_document', { token, is_yes: isYes, name, signature, reason });
    if (error) throw error;
  },
  async tell(token, what, body, amount) {
    const { error } = await (await connect()).rpc('tell_owner', { token, what, body, amount });
    if (error) throw error;
  },
};
