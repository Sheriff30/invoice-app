import { describe, expect, it } from 'vite-plus/test';

import { SAMPLE_INVOICES } from '@constants';

import { cleanAmount, emptyInvoiceForm, invoiceFormSchema, toInvoiceDto, toInvoiceForm } from './invoiceForm';

const [sample] = SAMPLE_INVOICES;
const messages = (form: unknown) =>
  Object.fromEntries((invoiceFormSchema.safeParse(form).error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]));

describe('the invoice form', () => {
  it('takes an invoice there and back unchanged', () => {
    const { createdOn, terms, description, currency, sender, client, items } = sample;
    expect(messages(toInvoiceForm(sample))).toEqual({});
    expect(toInvoiceDto(toInvoiceForm(sample), currency)).toEqual({ createdOn, terms, description, currency, sender, client, items });
  });

  it('names every gap before an invoice is sent', () => {
    const errors = messages(emptyInvoiceForm());
    expect(errors['sender.street']).toBe('empty');
    expect(errors['client.email']).toBe('empty');
    expect(errors['items.0.name']).toBe('empty');
    expect(errors['items.0.price']).toBe('empty');
    expect(Object.keys(errors)).toHaveLength(13);
  });

  it('wants a real email, a quantity and at least one item', () => {
    const form = toInvoiceForm(sample);
    expect(messages({ ...form, client: { ...form.client, email: 'nobody' } })).toEqual({ 'client.email': 'email' });
    expect(messages({ ...form, items: [] })).toEqual({ items: 'items' });
    expect(messages({ ...form, items: [{ name: 'x', quantity: '0', price: '1' }] })).toEqual({ 'items.0.quantity': 'empty' });
  });

  it('starts a new invoice with the last sender', () => {
    expect(emptyInvoiceForm(sample).sender).toEqual(sample.sender);
    expect(emptyInvoiceForm(sample).client.name).toBe('');
  });

  it('keeps amounts to digits, one point and two decimals', () => {
    expect(cleanAmount('12.345', 8)).toBe('12.34');
    expect(cleanAmount('1a2..5', 8)).toBe('12.5');
    expect(cleanAmount('-7', 8)).toBe('7');
    expect(cleanAmount('123456789', 5)).toBe('12345');
  });
});
