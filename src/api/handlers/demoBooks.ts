import type { Book, BookStore, Doc, EventKind, Fresh, Payment, PortalStore, Schedule, Settings, TableName, Tables } from '@app-types';
import { dueStep, round2, sumsOf } from '@books';
import { DEMO_TOKEN } from '@constants';
import { addDays, getPersistentData, newInvoiceCode, persistData, toDay } from '@utils';

import { sampleBook } from './sampleBook';

const STORAGE_KEY = 'invoice-books';

/** The same refusals the database gives, by the same names. */
const refuse = (reason: string): never => {
  throw Object.assign(new Error(reason), { code: 'P0001' });
};

const today = () => toDay(new Date());
const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

/** Where storage is blocked or full, the book lasts until the page is reloaded. */
let inMemory: Book | null = null;
const load = (): Book => inMemory ?? getPersistentData<Book, null>(STORAGE_KEY) ?? sampleBook(today());
const keep = (book: Book) => {
  try {
    persistData(STORAGE_KEY, book);
    inMemory = null;
  } catch {
    inMemory = book;
  }
};

const note = (book: Book, documentId: string, what: EventKind, detail: Record<string, string | number> = {}, isTheirs = false): Book => ({
  ...book,
  events: [{ id: (book.events[0]?.id ?? 0) + 1, documentId, what, detail, isTheirs, isSeen: !isTheirs, at: now() }, ...book.events],
});

const PREFIX = { invoice: '', quote: 'Q-', credit: 'CN-' } as const;
function numbered(book: Book, { kind, createdOn }: Pick<Doc, 'kind' | 'createdOn'>): { book: Book; code: string } {
  const taken = book.documents.map((doc) => doc.code);
  if (book.settings.numbering === 'letters') return { book, code: newInvoiceCode(taken) };
  const year = createdOn.slice(0, 4);
  const slot = `${kind}${year}`;
  let number = book.settings.nextNumbers[slot] ?? 1;
  const codeOf = () => `${PREFIX[kind]}${year}-${String(number).padStart(4, '0')}`;
  while (taken.includes(codeOf())) number += 1;
  const code = codeOf();
  return { book: { ...book, settings: { ...book.settings, nextNumbers: { ...book.settings.nextNumbers, [slot]: number + 1 } } }, code };
}

const NEW_DOC: Omit<Doc, 'id' | 'code' | 'token' | 'createdAt' | 'createdOn' | 'dueOn'> = {
  kind: 'invoice',
  status: 'draft',
  clientId: null,
  client: {},
  sender: {},
  description: '',
  currency: 'GBP',
  rate: 1,
  items: [],
  discount: null,
  notes: '',
  instalments: null,
  language: 'en',
  sourceId: null,
  scheduleId: null,
  scheduleOn: null,
  answer: null,
  sub: 0,
  off: 0,
  tax: 0,
  total: 0,
  paid: 0,
  sentAt: null,
  viewedAt: null,
};

/** Adds or changes a document by the rules the database keeps. */
function saveDoc(book: Book, row: Partial<Doc>): { book: Book; saved: Doc } {
  const old = book.documents.find((doc) => doc.id === row.id);
  let next = book;
  const draft: Doc = {
    ...NEW_DOC,
    id: newId(),
    code: '',
    token: `${DEMO_TOKEN}${newId()}`,
    createdAt: now(),
    createdOn: today(),
    dueOn: today(),
    ...old,
    ...row,
  };
  const saved: Doc = { ...draft, ...sumsOf(draft.items, draft.discount), paid: old?.paid ?? 0 };
  if (old) {
    if (old.status !== 'draft' && saved.status === 'draft') refuse('already_sent');
    if (saved.status === 'void' && old.paid > 0) refuse('has_payments');
    if (saved.total < old.paid) refuse('below_paid');
  } else if (!saved.code) {
    const given = numbered(next, saved);
    next = given.book;
    saved.code = given.code;
  }
  if (saved.status === 'sent' && !saved.sentAt) saved.sentAt = now();
  next = { ...next, documents: old ? next.documents.map((doc) => (doc.id === saved.id ? saved : doc)) : [saved, ...next.documents] };
  if (!old) next = note(next, saved.id, 'created');
  if (saved.status === 'sent' && old?.status !== 'sent') next = note(next, saved.id, 'sent');
  if (saved.status === 'void' && old?.status !== 'void') next = note(next, saved.id, 'voided');
  if (old && old.status !== 'draft' && saved.status === old.status)
    next = note(next, saved.id, 'edited', old.total === saved.total ? {} : { from: old.total, to: saved.total });
  return { book: next, saved };
}

const recount = (book: Book, documentId: string): Book => {
  const paid = round2(book.payments.reduce((sum, payment) => sum + (payment.documentId === documentId ? payment.amount : 0), 0));
  return { ...book, documents: book.documents.map((doc) => (doc.id === documentId ? { ...doc, paid } : doc)) };
};
function savePayment(book: Book, row: Partial<Payment>): { book: Book; saved: Payment } {
  const old = book.payments.find((payment) => payment.id === row.id);
  const saved: Payment = {
    id: newId(),
    documentId: '',
    paidOn: today(),
    amount: 0,
    method: 'transfer',
    reference: '',
    creditId: null,
    createdAt: now(),
    ...old,
    ...row,
  };
  const doc = book.documents.find(({ id }) => id === saved.documentId);
  if (doc?.kind !== 'invoice' || doc.status !== 'sent') refuse('not_open');
  const next = recount(
    { ...book, payments: old ? book.payments.map((payment) => (payment.id === saved.id ? saved : payment)) : [saved, ...book.payments] },
    saved.documentId,
  );
  const counted = next.documents.find(({ id }) => id === saved.documentId);
  if (counted && counted.paid > counted.total) refuse('too_much');
  return { book: old ? next : note(next, saved.documentId, 'paid', { amount: saved.amount, method: saved.method }), saved };
}

/** What a row starts from when it isn't told. */
const DEFAULTS: { [K in Exclude<TableName, 'documents' | 'payments'>]: () => Omit<Tables[K], 'id' | 'createdAt'> } = {
  clients: () => ({
    name: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    postCode: '',
    country: '',
    taxId: '',
    currency: 'GBP',
    language: 'en',
    note: '',
    isArchived: false,
  }),
  products: () => ({ name: '', price: 0, tax: 0 }),
  schedules: () => ({
    clientId: null,
    template: {
      client: {},
      sender: {},
      description: '',
      currency: 'GBP',
      rate: 1,
      items: [],
      discount: null,
      notes: '',
      language: 'en',
      terms: 30,
    },
    every: 'month',
    anchor: 1,
    nextOn: today(),
    untilOn: null,
    isOn: true,
    isSent: false,
    made: 0,
  }),
  projects: () => ({ clientId: null, name: '', rate: 0, currency: 'GBP', color: 0, budgetHours: null, isDone: false }),
  entries: () => ({ projectId: '', note: '', workedOn: today(), minutes: 0, startedAt: null, documentId: null }),
  expenses: () => ({
    spentOn: today(),
    vendor: '',
    category: 'other',
    amount: 0,
    tax: 0,
    currency: 'GBP',
    rate: 1,
    note: '',
    clientId: null,
    isBillable: false,
    documentId: null,
  }),
};

/** Makes the bills that have come due, as the nightly job does for an account. */
function makeDue(book: Book, day: string): Book {
  let next = book;
  for (const plan of book.schedules) {
    let on = plan.nextOn;
    let { made } = plan;
    while (plan.isOn && on <= day && (!plan.untilOn || on <= plan.untilOn)) {
      const { terms, ...template } = plan.template;
      next = saveDoc(next, {
        ...template,
        kind: 'invoice',
        status: plan.isSent ? 'sent' : 'draft',
        clientId: plan.clientId,
        createdOn: on,
        dueOn: addDays(on, terms),
        scheduleId: plan.id,
        scheduleOn: on,
      }).book;
      on = dueStep(on, plan);
      made += 1;
    }
    if (on === plan.nextOn) continue;
    const moved: Schedule = { ...plan, nextOn: on, made, isOn: !plan.untilOn || on <= plan.untilOn };
    next = { ...next, schedules: next.schedules.map((one) => (one.id === plan.id ? moved : one)) };
  }
  return next;
}

/** A visitor's books: the samples and whatever they do with them, kept in their own browser. */
export const demoBooks: BookStore = {
  read() {
    const book = load();
    const made = makeDue(book, today());
    if (made !== book) keep(made);
    return Promise.resolve(made);
  },

  save: async <K extends TableName>(table: K, row: Fresh<K>): Promise<Tables[K]> => {
    const book = load();
    if (table === 'documents') {
      const done = saveDoc(book, row as Partial<Doc>);
      keep(done.book);
      return done.saved as Tables[K];
    }
    if (table === 'payments') {
      const done = savePayment(book, row as Partial<Payment>);
      keep(done.book);
      return done.saved as Tables[K];
    }
    const rows = book[table] as Tables[K][];
    const old = rows.find((one) => one.id === row.id);
    const saved = { ...DEFAULTS[table as keyof typeof DEFAULTS](), id: newId(), createdAt: now(), ...old, ...row } as Tables[K];
    keep({ ...book, [table]: old ? rows.map((one) => (one.id === saved.id ? saved : one)) : [saved, ...rows] });
    return saved;
  },

  async remove(table, id) {
    const book = load();
    if (table === 'documents' && (book.documents.find((doc) => doc.id === id)?.paid ?? 0) > 0) refuse('has_payments');
    const gone = { ...book, [table]: (book[table] as { id: string }[]).filter((row) => row.id !== id) };
    const paid = book.payments.find((payment) => payment.id === id);
    if (table === 'payments' && paid) keep(recount(gone, paid.documentId));
    else if (table === 'documents') {
      // Hours and costs that were on it can be billed again.
      const free = <T extends { documentId: string | null }>(rows: T[]) =>
        rows.map((row) => (row.documentId === id ? { ...row, documentId: null } : row));
      keep({
        ...gone,
        entries: free(gone.entries),
        expenses: free(gone.expenses),
        events: gone.events.filter((event) => event.documentId !== id),
      });
    } else if (table === 'projects') keep({ ...gone, entries: gone.entries.filter((entry) => entry.projectId !== id) });
    else keep(gone);
  },

  async saveSettings(settings: Partial<Settings>) {
    const book = load();
    keep({ ...book, settings: { ...book.settings, ...settings } });
  },

  async remind(documentId, detail) {
    keep(note(load(), documentId, 'reminded', detail));
  },

  async seeEvents() {
    const book = load();
    keep({ ...book, events: book.events.map((event) => (event.isSeen ? event : { ...event, isSeen: true })) });
  },
};

const byToken = (book: Book, token: string) => book.documents.find((doc) => doc.token === token && doc.status !== 'draft');

/** The client's page of a demo document. It opens in this browser only, being nowhere else. */
export const demoPortal: PortalStore = {
  async open(token) {
    const book = load();
    const doc = byToken(book, token);
    if (!doc) return null;
    const { clientId: _client, scheduleId: _plan, scheduleOn: _on, sourceId: _source, rate: _rate, ...document } = doc;
    return {
      document,
      payments: book.payments
        .filter((payment) => payment.documentId === doc.id)
        .map(({ paidOn, amount, method }) => ({ paidOn, amount, method })),
      look: book.settings,
      said: book.events
        .filter((event) => event.documentId === doc.id && event.isTheirs && (event.what === 'asked' || event.what === 'said_paid'))
        .map(({ what, detail, at }) => ({ what, detail, at }))
        .toReversed(),
    };
  },
  async answer(token, { isYes, name, signature, reason }) {
    const book = load();
    const doc = byToken(book, token);
    if (doc?.kind !== 'quote' || doc.status !== 'sent') return refuse('answered');
    const answered: Doc = { ...doc, status: isYes ? 'accepted' : 'declined', answer: { isYes, name, signature, reason, at: now() } };
    keep(
      note(
        { ...book, documents: book.documents.map((one) => (one.id === doc.id ? answered : one)) },
        doc.id,
        isYes ? 'accepted' : 'declined',
        { name, reason },
        true,
      ),
    );
  },
  async tell(token, what, body, amount) {
    const book = load();
    const doc = byToken(book, token);
    if (!doc) return refuse('not_here');
    keep(note(book, doc.id, what, { body, ...(amount !== undefined && { amount }) }, true));
  },
};

/** Puts the samples back as they were. */
export const resetDemoBooks = () => {
  inMemory = null;
  localStorage.removeItem(STORAGE_KEY);
};
