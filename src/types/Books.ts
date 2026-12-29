import type { Currency } from './Invoice';

/** Everything here reads as the database keeps it, with its columns in camel case. Days are `yyyy-MM-dd`. */
export type Party = {
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  postCode: string;
  country: string;
  taxId: string;
  bank: string;
};

export type Line = { name: string; quantity: number; price: number; /** A percentage. */ tax: number };
export type Discount = { kind: 'percent' | 'amount'; value: number };
export type Instalment = { on: string; share: number };
export type Tongue = 'en' | 'ar';

export type DocKind = 'invoice' | 'quote' | 'credit';
export type DocStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'void';
/** What people are shown: the stored status, with the money and the day taken into account. */
export type ShownStatus = 'draft' | 'pending' | 'paid' | 'part' | 'overdue' | 'accepted' | 'declined' | 'expired' | 'void' | 'issued';

export type Answer = {
  isYes: boolean;
  name: string;
  /** The strokes of it, as an SVG path 400 by 160. */ signature: string;
  reason: string;
  at: string;
};

export type DocForSave = {
  kind: DocKind;
  status: DocStatus;
  clientId: string | null;
  client: Partial<Party>;
  sender: Partial<Party>;
  createdOn: string;
  dueOn: string;
  description: string;
  currency: Currency;
  /** What one unit was worth in the home currency on the day. */
  rate: number;
  items: Line[];
  discount: Discount | null;
  notes: string;
  instalments: Instalment[] | null;
  language: Tongue;
  sourceId: string | null;
};
export type Doc = DocForSave & {
  id: string;
  code: string;
  token: string;
  scheduleId: string | null;
  scheduleOn: string | null;
  answer: Answer | null;
  sub: number;
  off: number;
  tax: number;
  total: number;
  paid: number;
  sentAt: string | null;
  viewedAt: string | null;
  createdAt: string;
};

export type PayMethod = 'transfer' | 'card' | 'cash' | 'cheque' | 'wallet' | 'credit';
export type Payment = {
  id: string;
  documentId: string;
  paidOn: string;
  amount: number;
  method: PayMethod;
  reference: string;
  creditId: string | null;
  createdAt: string;
};

export type Client = Omit<Party, 'bank'> & {
  id: string;
  currency: Currency;
  language: Tongue;
  note: string;
  isArchived: boolean;
  createdAt: string;
};
export type Product = { id: string; name: string; price: number; tax: number; createdAt: string };

export type Every = 'week' | 'month' | 'quarter' | 'year';
export type ScheduleTemplate = Pick<
  DocForSave,
  'client' | 'sender' | 'description' | 'currency' | 'rate' | 'items' | 'discount' | 'notes' | 'language'
> & {
  terms: number;
};
export type Schedule = {
  id: string;
  clientId: string | null;
  template: ScheduleTemplate;
  every: Every;
  anchor: number;
  nextOn: string;
  untilOn: string | null;
  isOn: boolean;
  isSent: boolean;
  made: number;
  createdAt: string;
};

export type Project = {
  id: string;
  clientId: string | null;
  name: string;
  rate: number;
  currency: Currency;
  color: number;
  budgetHours: number | null;
  isDone: boolean;
  createdAt: string;
};
export type Entry = {
  id: string;
  projectId: string;
  note: string;
  workedOn: string;
  minutes: number;
  /** Only while the clock is running. */
  startedAt: string | null;
  documentId: string | null;
  createdAt: string;
};

export type ExpenseCategory = 'software' | 'equipment' | 'travel' | 'office' | 'people' | 'marketing' | 'fees' | 'other';
export type Expense = {
  id: string;
  spentOn: string;
  vendor: string;
  category: ExpenseCategory;
  amount: number;
  tax: number;
  currency: Currency;
  rate: number;
  note: string;
  clientId: string | null;
  isBillable: boolean;
  documentId: string | null;
  createdAt: string;
};

export type EventKind =
  | 'created'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'declined'
  | 'paid'
  | 'reminded'
  | 'said_paid'
  | 'asked'
  | 'voided'
  | 'edited';
export type DocEvent = {
  id: number;
  documentId: string;
  what: EventKind;
  detail: Record<string, string | number>;
  /** The client did it, on their page. */
  isTheirs: boolean;
  isSeen: boolean;
  at: string;
};

export type Paper = 'classic' | 'band' | 'ledger';
export type Settings = {
  sender: Partial<Party>;
  logo: string;
  color: string;
  paper: Paper;
  currency: Currency;
  rates: Partial<Record<Currency, number>>;
  tax: number;
  terms: number;
  notes: string;
  numbering: 'letters' | 'year';
  nextNumbers: Record<string, number>;
  lateFee: number;
};

/** What is kept in lists: each its own table. */
export type Tables = {
  clients: Client;
  products: Product;
  documents: Doc;
  payments: Payment;
  schedules: Schedule;
  projects: Project;
  entries: Entry;
  expenses: Expense;
};
export type TableName = keyof Tables;
export type Book = { settings: Settings; events: DocEvent[] } & { [K in TableName]: Tables[K][] };

/** What a new row needs; the rest has an answer already. */
export type Fresh<K extends TableName> = Partial<Tables[K]>;

/** Where the books live: the account's database, or a visitor's own browser. */
export type BookStore = {
  read: () => Promise<Book>;
  /** Adds a row, or changes the one with this id. */
  save: <K extends TableName>(table: K, row: Fresh<K>) => Promise<Tables[K]>;
  remove: (table: TableName, id: string) => Promise<void>;
  saveSettings: (settings: Partial<Settings>) => Promise<void>;
  /** Writes on a document's record that its client was reminded. */
  remind: (documentId: string, detail: Record<string, string | number>) => Promise<void>;
  seeEvents: () => Promise<void>;
};

/** What a client is shown at the document's own address, with no account. */
export type SharedDoc = {
  document: Omit<Doc, 'clientId' | 'scheduleId' | 'scheduleOn' | 'sourceId' | 'rate'>;
  payments: Pick<Payment, 'paidOn' | 'amount' | 'method'>[];
  look: Pick<Settings, 'logo' | 'color' | 'paper'>;
  said: Pick<DocEvent, 'what' | 'detail' | 'at'>[];
};
export type PortalStore = {
  open: (token: string) => Promise<SharedDoc | null>;
  answer: (token: string, answer: { isYes: boolean; name: string; signature: string; reason: string }) => Promise<void>;
  tell: (token: string, what: 'asked' | 'said_paid', body: string, amount?: number) => Promise<void>;
};
