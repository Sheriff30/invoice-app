// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { demoBooks, demoPortal, resetDemoBooks } from './demoBooks';

const NOW = new Date('2027-03-15T10:00:00Z');
const item = { name: 'Logo', quantity: 2, price: 100, tax: 10 };

const read = () => demoBooks.read();
const send = (change = {}) =>
  demoBooks.save('documents', {
    kind: 'invoice',
    status: 'sent',
    client: { name: 'Omar Farid' },
    items: [item],
    createdOn: '2027-03-15',
    dueOn: '2027-03-29',
    ...change,
  });
const pay = (documentId: string, amount: number) =>
  demoBooks.save('payments', { documentId, amount, paidOn: '2027-03-15', method: 'transfer' });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  resetDemoBooks();
});
afterEach(() => vi.useRealTimers());

describe("a visitor's books", () => {
  it('adds up a document itself, whatever it was told', async () => {
    const doc = await send({ total: 1, paid: 999 });
    expect(doc).toMatchObject({ total: 220, paid: 0 });
    expect(doc.code).toMatch(/^[A-Z]{2}\d{4}$/);
  });

  it('counts what has been paid, and takes no more than is owed', async () => {
    const doc = await send();
    const paid = await pay(doc.id, 120);
    expect((await read()).documents.find(({ id }) => id === doc.id)?.paid).toBe(120);

    await expect(pay(doc.id, 100.01)).rejects.toThrow('too_much');
    await expect(demoBooks.remove('documents', doc.id)).rejects.toThrow('has_payments');

    await demoBooks.remove('payments', paid.id);
    expect((await read()).documents.find(({ id }) => id === doc.id)?.paid).toBe(0);
  });

  it('takes no money for a draft', async () => {
    const draft = await send({ status: 'draft' });
    await expect(pay(draft.id, 10)).rejects.toThrow('not_open');
  });

  it('frees the hours that were on an invoice when it goes', async () => {
    const doc = await send();
    const project = await demoBooks.save('projects', { name: 'Site', rate: 50, currency: 'GBP' });
    const entry = await demoBooks.save('entries', { projectId: project.id, minutes: 60, workedOn: '2027-03-15', documentId: doc.id });
    await demoBooks.remove('documents', doc.id);
    expect((await read()).entries.find(({ id }) => id === entry.id)?.documentId).toBeNull();
  });

  it('makes every bill that came due while nobody looked, once', async () => {
    const plan = await demoBooks.save('schedules', {
      template: {
        client: { name: 'Omar Farid' },
        sender: {},
        description: 'Care',
        currency: 'GBP',
        rate: 1,
        items: [item],
        discount: null,
        notes: '',
        language: 'en',
        terms: 14,
      },
      every: 'month',
      anchor: 31,
      nextOn: '2027-01-31',
      isOn: true,
      isSent: true,
    });
    const made = (await read()).documents.filter(({ scheduleId }) => scheduleId === plan.id);
    expect(made.map(({ createdOn }) => createdOn).toSorted()).toEqual(['2027-01-31', '2027-02-28']);

    const again = await read();
    expect(again.documents.filter(({ scheduleId }) => scheduleId === plan.id)).toHaveLength(2);
    expect(again.schedules.find(({ id }) => id === plan.id)).toMatchObject({ nextOn: '2027-03-31', made: 2 });
  });
});

describe("a client's own page", () => {
  it('shows a sent document, without what is only for the business', async () => {
    const doc = await send();
    const shared = await demoPortal.open(doc.token);
    expect(shared?.document).toMatchObject({ code: doc.code, total: 220 });
    expect(shared?.document).not.toHaveProperty('clientId');
  });

  it('does not show a draft', async () => {
    const draft = await send({ status: 'draft' });
    expect(await demoPortal.open(draft.token)).toBeNull();
  });

  it('takes one answer to a quote', async () => {
    const quote = await send({ kind: 'quote' });
    const yes = { isYes: true, name: 'Omar Farid', signature: 'M0 0L10 10', reason: '' };
    await demoPortal.answer(quote.token, yes);
    expect((await read()).documents.find(({ id }) => id === quote.id)?.status).toBe('accepted');
    await expect(demoPortal.answer(quote.token, { ...yes, isYes: false })).rejects.toThrow('answered');
  });
});
