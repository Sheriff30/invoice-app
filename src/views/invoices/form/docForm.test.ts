import { describe, expect, it } from 'vite-plus/test';

import { sampleBook } from '@api/handlers/sampleBook';

import { cleanAmount, docFormSchema, emptyDocForm, splitInto, toDocDto, toDocForm } from './docForm';

const TODAY = '2027-03-15';
const book = sampleBook(TODAY);

describe('the form of a document', () => {
  it('gives back the document it was filled from', () => {
    const doc = book.documents.find(({ kind, items }) => kind === 'invoice' && items.length > 1);
    if (!doc) throw new Error('The samples have no such invoice');
    const dto = toDocDto(toDocForm(doc), book.settings, doc);
    expect(dto).toMatchObject({ createdOn: doc.createdOn, dueOn: doc.dueOn, currency: doc.currency, rate: doc.rate, notes: doc.notes });
    expect(dto.items).toEqual(doc.items.map(({ name, quantity, price, tax }) => ({ name, quantity, price, tax })));
  });

  it('asks for a client and a line before sending', () => {
    const empty = docFormSchema.safeParse(emptyDocForm(book, TODAY, 'invoice'));
    const missing = empty.error?.issues.map(({ path }) => path.join('.')) ?? [];
    expect(missing).toEqual(expect.arrayContaining(['client.name', 'items.0.name', 'items.0.price']));
  });

  it('never falls due before it was written', () => {
    const form = { ...emptyDocForm(book, TODAY, 'invoice'), dueOn: '2027-03-01' };
    expect(toDocDto(form, book.settings).dueOn).toBe(TODAY);
  });

  it('keeps an agreed plan of parts, moved with its due date', () => {
    const instalments = [
      { on: '2027-03-20', share: 40 },
      { on: '2027-04-20', share: 60 },
    ];
    const doc = { ...book.documents[0], createdOn: TODAY, dueOn: '2027-03-20', instalments };
    const form = { ...toDocForm(doc), dueOn: '2027-03-22' };
    expect(toDocDto(form, book.settings, doc).instalments).toEqual([
      { on: '2027-03-22', share: 40 },
      { on: '2027-04-22', share: 60 },
    ]);
  });
});

describe('splitInto', () => {
  it('shares out exactly a hundred', () => {
    const parts = splitInto(3, TODAY) ?? [];
    expect(parts.map(({ share }) => share)).toEqual([33.3334, 33.3333, 33.3333]);
    expect(parts.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(100, 6);
  });

  it('is nothing for one payment', () => {
    expect(splitInto(1, TODAY)).toBeNull();
  });
});

describe('cleanAmount', () => {
  it('leaves something a number can be read from', () => {
    expect(cleanAmount('1,250.999', 6)).toBe('1250.99');
    expect(cleanAmount('12.3.4', 6)).toBe('12.34');
    expect(cleanAmount('abc', 6)).toBe('');
  });
});
