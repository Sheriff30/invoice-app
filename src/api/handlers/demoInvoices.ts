import type { Invoice, InvoiceStore } from '@app-types';
import { SAMPLE_INVOICES } from '@constants';
import { addDays, getPersistentData, invoiceTotal, newInvoiceCode, persistData } from '@utils';

const STORAGE_KEY = 'invoice-demo';

const read = () => getPersistentData<Invoice[], Invoice[]>(STORAGE_KEY, SAMPLE_INVOICES);

const write = (invoices: Invoice[]) => {
  try {
    persistData(STORAGE_KEY, invoices);
  } catch {
    // Storage blocked or full: the change lasts until the page is reloaded.
  }
};

const change = (id: string, values: (invoice: Invoice) => Partial<Invoice>) => {
  const invoices = read();
  const current = invoices.find((invoice) => invoice.id === id);
  if (!current) throw new Error('This invoice is gone.');
  const next = { ...current, ...values(current) };
  write(invoices.map((invoice) => (invoice.id === id ? next : invoice)));
  return next;
};

/** A visitor's invoices: the samples and whatever they do with them, kept in their own browser. */
export const demoInvoices: InvoiceStore = {
  getAll: async () => read(),

  async create(invoice, status) {
    const invoices = read();
    const created: Invoice = {
      ...invoice,
      id: crypto.randomUUID(),
      code: newInvoiceCode(invoices.map(({ code }) => code)),
      status,
      dueOn: addDays(invoice.createdOn, invoice.terms),
      total: invoiceTotal(invoice.items),
    };
    write([created, ...invoices]);
    return created;
  },

  update: async (id, invoice, status) =>
    change(id, () => ({ ...invoice, status, dueOn: addDays(invoice.createdOn, invoice.terms), total: invoiceTotal(invoice.items) })),

  markAsPaid: async (id) => change(id, () => ({ status: 'paid' })),

  async remove(id) {
    write(read().filter((invoice) => invoice.id !== id));
  },
};

/** Puts the samples back as they were. */
export const resetDemoInvoices = () => localStorage.removeItem(STORAGE_KEY);
