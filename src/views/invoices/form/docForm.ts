import { z } from 'zod';

import type { Book, Client, Doc, DocForSave, DocKind, Instalment, Party } from '@app-types';
import { daysBetween, rateOf } from '@books';
import { CURRENCIES } from '@constants';
import { addDays } from '@utils';

import { newDoc, partyOf } from '../docDefaults';

/** The error messages, as keys of `form.errors`. */
export type DocFormError = 'empty' | 'email' | 'items' | 'percent';

const required = z
  .string()
  .trim()
  .min(1, 'empty' satisfies DocFormError);
const amount = required.refine((value) => Number(value) > 0, 'empty' satisfies DocFormError);
const percent = z.string().refine((value) => Number(value) <= 100, 'percent' satisfies DocFormError);
const free = z.string();

const address = { street: free, city: free, postCode: free, country: free, name: free, phone: free, taxId: free };

/** What sending a document takes. A draft may leave any of it for later. */
export const docFormSchema = z.object({
  createdOn: required,
  dueOn: required,
  description: free,
  currency: z.enum(CURRENCIES as ['GBP', ...string[]]),
  language: z.enum(['en', 'ar']),
  clientId: z.string().nullable(),
  sender: z.object({ ...address, email: free, bank: free }),
  client: z.object({
    ...address,
    name: required,
    email: free.trim().refine((value) => !value || z.email().safeParse(value).success, 'email' satisfies DocFormError),
  }),
  items: z.array(z.object({ name: required, quantity: amount, price: required, tax: percent })).min(1, 'items' satisfies DocFormError),
  discountKind: z.enum(['percent', 'amount']),
  discount: free,
  parts: z.number(),
  notes: free,
});

/** Quantities and prices stay text while they are typed. */
export type DocForm = z.infer<typeof docFormSchema>;
export type DocFormItem = DocForm['items'][number];

export const emptyItem = (tax: number): DocFormItem => ({ name: '', quantity: '1', price: '', tax: String(tax) });

const EMPTY_PARTY = { name: '', email: '', phone: '', street: '', city: '', postCode: '', country: '', taxId: '', bank: '' };
const toParty = (party: Partial<Party>) => ({ ...EMPTY_PARTY, ...party });

const toForm = (doc: DocForSave, items: DocFormItem[]): DocForm => ({
  createdOn: doc.createdOn,
  dueOn: doc.dueOn,
  description: doc.description,
  currency: doc.currency,
  language: doc.language,
  clientId: doc.clientId,
  sender: toParty(doc.sender),
  client: toParty(doc.client),
  items,
  discountKind: doc.discount?.kind ?? 'percent',
  discount: doc.discount ? String(doc.discount.value) : '',
  parts: doc.instalments?.length ?? 1,
  notes: doc.notes,
});

/** A new document starts from today, with the settings' answers already in. */
export const emptyDocForm = (book: Book, today: string, kind: DocKind, client?: Client): DocForm =>
  toForm(newDoc(book, today, kind, client), [emptyItem(book.settings.tax)]);

export const toDocForm = (doc: Doc): DocForm =>
  toForm(
    doc,
    doc.items.map(({ name, quantity, price, tax }) => ({ name, quantity: String(quantity), price: price.toFixed(2), tax: String(tax) })),
  );

/** Filled in from someone in the book. */
export const clientFields = (client: Client) => toParty(partyOf(client));

const trimmed = (party: Record<string, string>): Partial<Party> =>
  Object.fromEntries(
    Object.entries(party)
      .map(([key, value]) => [key, value.trim()])
      .filter(([, value]) => value),
  );

/** The same share on each of `count` days, from the first due date and a month apart; the first takes the crumbs. */
export function splitInto(count: number, dueOn: string): Instalment[] | null {
  if (count < 2) return null;
  const share = Math.floor(1_000_000 / count) / 10_000;
  const first = Number((100 - share * (count - 1)).toFixed(4));
  return Array.from({ length: count }, (_, index) => ({ on: addDays(dueOn, index * 30), share: index ? share : first }));
}

export const toDocDto = (form: DocForm, settings: Book['settings'], doc?: Doc): Omit<DocForSave, 'kind' | 'status' | 'sourceId'> => {
  const currency = form.currency as DocForSave['currency'];
  const kept = doc?.instalments;
  // Parts that were agreed keep their own days and shares, moving only if the due date does.
  const moved = doc ? daysBetween(doc.dueOn, form.dueOn) : 0;
  const instalments =
    kept?.length === form.parts ? kept.map(({ on, share }) => ({ on: addDays(on, moved), share })) : splitInto(form.parts, form.dueOn);
  return {
    clientId: form.clientId,
    client: trimmed(form.client),
    sender: trimmed(form.sender),
    createdOn: form.createdOn,
    dueOn: form.dueOn < form.createdOn ? form.createdOn : form.dueOn,
    description: form.description.trim(),
    currency,
    // The rate stays as it was on the day, unless the currency itself changes.
    rate: doc?.currency === currency ? doc.rate : rateOf(settings, currency),
    items: form.items.map(({ name, quantity, price, tax }) => ({
      name: name.trim(),
      quantity: Number(quantity) || 0,
      price: Number(price) || 0,
      tax: Math.min(100, Number(tax) || 0),
    })),
    discount: Number(form.discount) > 0 ? { kind: form.discountKind, value: Number(form.discount) } : null,
    notes: form.notes.trim(),
    instalments,
    language: form.language,
  };
};

/** Keeps a number typeable: Latin digits, one point, two decimals. */
export const cleanAmount = (value: string, integerDigits: number) => {
  const [whole = '', ...decimals] = value.replace(/[^\d.]/g, '').split('.');
  const integer = whole.slice(0, integerDigits);
  return decimals.length ? `${integer}.${decimals.join('').slice(0, 2)}` : integer;
};
