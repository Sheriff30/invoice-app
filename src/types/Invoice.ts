export type InvoiceStatus = 'draft' | 'pending' | 'paid';

export type Currency = 'GBP' | 'USD' | 'EUR' | 'EGP' | 'SAR' | 'AED';

export type Address = { street: string; city: string; postCode: string; country: string };

export type InvoiceItem = { name: string; quantity: number; price: number };

/** What the form fills in. Dates are calendar days, `yyyy-MM-dd`. */
export type InvoiceForSaveDto = {
  createdOn: string;
  /** Days the client has to pay. */
  terms: number;
  description: string;
  currency: Currency;
  sender: Address;
  client: Address & { name: string; email: string };
  items: InvoiceItem[];
};

export type Invoice = InvoiceForSaveDto & {
  id: string;
  /** What people see: two letters and four digits. */
  code: string;
  status: InvoiceStatus;
  dueOn: string;
  total: number;
};

/** Where invoices live: the account's database, or a visitor's own browser. */
export type InvoiceStore = {
  getAll: () => Promise<Invoice[]>;
  create: (invoice: InvoiceForSaveDto, status: 'draft' | 'pending') => Promise<Invoice>;
  update: (id: string, invoice: InvoiceForSaveDto, status: 'draft' | 'pending') => Promise<Invoice>;
  markAsPaid: (id: string) => Promise<Invoice>;
  remove: (id: string) => Promise<void>;
};
