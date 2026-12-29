import type { Book, Client, Doc, DocForSave, DocKind, Party, Tongue } from '@app-types';
import { rateOf } from '@books';
import { addDays } from '@utils';

export const partyOf = ({ name, email, phone, street, city, postCode, country, taxId }: Client): Partial<Party> => ({
  name,
  email,
  phone,
  street,
  city,
  postCode,
  country,
  taxId,
});

/** What a new document says before anyone has typed anything. */
export function newDoc(book: Book, today: string, kind: DocKind = 'invoice', client?: Client): DocForSave {
  const { settings } = book;
  const currency = client?.currency ?? settings.currency;
  const last = book.documents.find((doc) => doc.sender.street);
  return {
    kind,
    status: 'draft',
    clientId: client?.id ?? null,
    client: client ? partyOf(client) : {},
    sender: Object.keys(settings.sender).length ? settings.sender : (last?.sender ?? {}),
    createdOn: today,
    dueOn: addDays(today, settings.terms),
    description: '',
    currency,
    rate: rateOf(settings, currency),
    items: [],
    discount: null,
    notes: settings.notes,
    instalments: null,
    language: client?.language ?? 'en',
    sourceId: null,
  };
}

/** The parts of a document that another can be made from. */
export function copyOf(doc: Doc, today: string, change: Partial<DocForSave> = {}): DocForSave {
  const { kind, clientId, client, sender, description, currency, rate, items, discount, notes, language, createdOn, dueOn } = doc;
  const terms = Math.round((Date.parse(dueOn) - Date.parse(createdOn)) / 86_400_000);
  return {
    kind,
    status: 'draft',
    clientId,
    client,
    sender,
    createdOn: today,
    dueOn: addDays(today, terms),
    description,
    currency,
    rate,
    items,
    discount,
    notes,
    instalments: null,
    language: language satisfies Tongue,
    sourceId: null,
    ...change,
  };
}

export const sharedUrl = (token: string): string => `${window.location.origin}/d/${token}`;
