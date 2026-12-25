import type { Currency, Database, Invoice, InvoiceForSaveDto, InvoiceStatus, InvoiceStore } from '@app-types';
import { newInvoiceCode } from '@utils';

type InvoicesTable = Database['invoices']['Tables']['invoices'];

type Row = InvoicesTable['Row'];

// Loaded once someone signs in: a visitor trying the app never downloads Supabase.
const invoices = async () => (await import('@api/config/SupabaseClient')).supabase.from('invoices');

const TAKEN = '23505';
const ATTEMPTS = 5;

const toInvoice = (row: Row): Invoice => ({
  id: row.id,
  code: row.code,
  status: row.status as InvoiceStatus,
  createdOn: row.created_on,
  terms: row.terms,
  dueOn: row.due_on,
  description: row.description,
  currency: row.currency as Currency,
  sender: { street: row.sender_street, city: row.sender_city, postCode: row.sender_post_code, country: row.sender_country },
  client: {
    name: row.client_name,
    email: row.client_email,
    street: row.client_street,
    city: row.client_city,
    postCode: row.client_post_code,
    country: row.client_country,
  },
  items: row.items,
  total: row.total,
});

const toColumns = ({ sender, client, createdOn, terms, description, currency, items }: InvoiceForSaveDto) => ({
  created_on: createdOn,
  terms,
  description,
  currency,
  sender_street: sender.street,
  sender_city: sender.city,
  sender_post_code: sender.postCode,
  sender_country: sender.country,
  client_name: client.name,
  client_email: client.email,
  client_street: client.street,
  client_city: client.city,
  client_post_code: client.postCode,
  client_country: client.country,
  items,
});

const change = async (id: string, values: InvoicesTable['Update']) => {
  const { data, error } = await (await invoices()).update(values).eq('id', id).select().single();
  if (error) throw error;
  return toInvoice(data);
};

/** The signed-in person's invoices. The database adds up totals and due dates, and shows nobody anyone else's. */
export const accountInvoices: InvoiceStore = {
  async getAll() {
    const { data, error } = await (await invoices()).select().order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(toInvoice);
  },

  async create(invoice, status) {
    for (let attempt = 1; ; attempt += 1) {
      const { data, error } = await (
        await invoices()
      )
        .insert({ ...toColumns(invoice), status, code: newInvoiceCode() })
        .select()
        .single();
      if (!error) return toInvoice(data);
      // This person already has an invoice with that code: draw another.
      if (error.code !== TAKEN || attempt === ATTEMPTS) throw error;
    }
  },

  update: (id, invoice, status) => change(id, { ...toColumns(invoice), status }),

  markAsPaid: (id) => change(id, { status: 'paid' }),

  async remove(id) {
    const { error } = await (await invoices()).delete().eq('id', id);
    if (error) throw error;
  },
};
