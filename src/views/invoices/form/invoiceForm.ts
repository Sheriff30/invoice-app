import { z } from 'zod';

import type { Currency, Invoice, InvoiceForSaveDto } from '@app-types';
import { toDay } from '@utils';

/** The error messages, as keys of `form.errors`. */
export type InvoiceFormError = 'empty' | 'email' | 'items';

const required = z
  .string()
  .trim()
  .min(1, 'empty' satisfies InvoiceFormError);
const amount = required.refine((value) => Number(value) > 0, 'empty' satisfies InvoiceFormError);

const address = { street: required, city: required, postCode: required, country: required };

/** What sending an invoice takes. A draft may leave any of it for later. */
export const invoiceFormSchema = z.object({
  createdOn: required,
  terms: z.number(),
  description: required,
  sender: z.object(address),
  client: z.object({ ...address, name: required, email: required.pipe(z.email('email' satisfies InvoiceFormError)) }),
  items: z.array(z.object({ name: required, quantity: amount, price: required })).min(1, 'items' satisfies InvoiceFormError),
});

/** Quantities and prices stay text while they are typed. */
export type InvoiceForm = z.infer<typeof invoiceFormSchema>;

export type InvoiceFormItem = InvoiceForm['items'][number];

export const EMPTY_ITEM: InvoiceFormItem = { name: '', quantity: '1', price: '' };

const EMPTY_ADDRESS = { street: '', city: '', postCode: '', country: '' };

const DEFAULT_TERMS = 30;

/** A new invoice starts from today, sent by whoever sent the last one. */
export const emptyInvoiceForm = (lastInvoice?: Invoice): InvoiceForm => ({
  createdOn: toDay(new Date()),
  terms: DEFAULT_TERMS,
  description: '',
  sender: lastInvoice?.sender ?? EMPTY_ADDRESS,
  client: { ...EMPTY_ADDRESS, name: '', email: '' },
  items: [EMPTY_ITEM],
});

export const toInvoiceForm = ({ createdOn, terms, description, sender, client, items }: Invoice): InvoiceForm => ({
  createdOn,
  terms,
  description,
  sender,
  client,
  items: items.map(({ name, quantity, price }) => ({ name, quantity: String(quantity), price: price.toFixed(2) })),
});

const trimmed = <T extends Record<string, string>>(fields: T) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()])) as T;

export const toInvoiceDto = (
  { createdOn, terms, description, sender, client, items }: InvoiceForm,
  currency: Currency,
): InvoiceForSaveDto => ({
  createdOn,
  terms,
  description: description.trim(),
  currency,
  sender: trimmed(sender),
  client: trimmed(client),
  items: items.map(({ name, quantity, price }) => ({ name: name.trim(), quantity: Number(quantity) || 0, price: Number(price) || 0 })),
});

/** Keeps a number typeable: Latin digits, one point, two decimals. */
export const cleanAmount = (value: string, integerDigits: number) => {
  const [whole = '', ...decimals] = value.replace(/[^\d.]/g, '').split('.');
  const integer = whole.slice(0, integerDigits);
  return decimals.length ? `${integer}.${decimals.join('').slice(0, 2)}` : integer;
};
