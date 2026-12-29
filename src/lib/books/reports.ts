import type { Book, Client, Doc, Expense, ExpenseCategory } from '@app-types';
import { parseDay, toDay } from '@utils';

import { addUp, atHome, round2, taxesOf } from './money';
import { daysLate, isOpen, leftOf } from './status';

export type Span = { from: string; to: string };
const isIn = (day: string, { from, to }: Span) => day >= from && day <= to;

export const monthOf = (day: string) => day.slice(0, 7);
/** The months up to this one, oldest first, as `yyyy-MM`. */
export function lastMonths(today: string, count: number): string[] {
  const date = parseDay(today);
  return Array.from({ length: count }, (_, index) =>
    monthOf(toDay(new Date(date.getFullYear(), date.getMonth() - (count - 1 - index), 1))),
  );
}

/** What has been billed: invoices that went out, less the credit notes. */
const isBilled = (doc: Doc) => doc.kind !== 'quote' && doc.status === 'sent';
const signOf = (doc: Doc) => (doc.kind === 'credit' ? -1 : 1);
/** Money in from a credit note is no money. */
const isMoney = ({ method }: { method: string }) => method !== 'credit';

export type Month = { month: string; billed: number; received: number; spent: number };
export function byMonth(book: Book, months: string[]): Month[] {
  const docs = new Map(book.documents.map((doc) => [doc.id, doc]));
  const rows = new Map(months.map((month) => [month, { month, billed: [] as number[], received: [] as number[], spent: [] as number[] }]));
  for (const doc of book.documents) if (isBilled(doc)) rows.get(monthOf(doc.createdOn))?.billed.push(signOf(doc) * atHome(doc.total, doc));
  for (const payment of book.payments) {
    const doc = docs.get(payment.documentId);
    if (doc && isMoney(payment)) rows.get(monthOf(payment.paidOn))?.received.push(atHome(payment.amount, doc));
  }
  for (const expense of book.expenses) rows.get(monthOf(expense.spentOn))?.spent.push(atHome(expense.amount, expense));
  return [...rows.values()].map(({ month, billed, received, spent }) => ({
    month,
    billed: addUp(billed),
    received: addUp(received),
    spent: addUp(spent),
  }));
}

export const AGES = ['notDue', 'to30', 'to60', 'to90', 'over90'] as const;
export type Age = (typeof AGES)[number];
export const ageOf = (doc: Doc, today: string): Age => {
  const late = daysLate(doc, today);
  if (!late) return 'notDue';
  if (late <= 30) return 'to30';
  if (late <= 60) return 'to60';
  return late <= 90 ? 'to90' : 'over90';
};
/** What is owed, by how long it has been. */
export function aging(book: Book, today: string): Record<Age, { amount: number; docs: Doc[] }> {
  const open = book.documents.filter(isOpen);
  return Object.fromEntries(
    AGES.map((age) => {
      const docs = open.filter((doc) => ageOf(doc, today) === age);
      return [age, { amount: addUp(docs.map((doc) => atHome(leftOf(doc), doc))), docs }];
    }),
  ) as Record<Age, { amount: number; docs: Doc[] }>;
}

export type ClientSum = { client: Client | null; name: string; billed: number; owed: number; count: number };
export function byClient(book: Book, span: Span): ClientSum[] {
  const clients = new Map(book.clients.map((client) => [client.id, client]));
  const docs = book.documents.filter((doc) => isBilled(doc) && isIn(doc.createdOn, span));
  return [...Map.groupBy(docs, (doc) => doc.clientId ?? doc.client.name ?? '')]
    .map(([key, theirs]) => ({
      client: clients.get(key) ?? null,
      name: clients.get(key)?.name ?? theirs[0].client.name ?? '',
      billed: addUp(theirs.map((doc) => signOf(doc) * atHome(doc.total, doc))),
      owed: addUp(theirs.filter(isOpen).map((doc) => atHome(leftOf(doc), doc))),
      count: theirs.filter((doc) => doc.kind === 'invoice').length,
    }))
    .toSorted((a, b) => b.billed - a.billed);
}

export const CATEGORIES: ExpenseCategory[] = ['software', 'equipment', 'travel', 'office', 'people', 'marketing', 'fees', 'other'];
const sumExpenses = (expenses: Expense[]) => addUp(expenses.map((expense) => atHome(expense.amount, expense)));

export type Profit = { income: number; costs: { category: ExpenseCategory; amount: number }[]; spent: number; profit: number };
/** What was earned and what it cost, both without tax, which was never ours. */
export function profit(book: Book, span: Span): Profit {
  const income = addUp(
    book.documents
      .filter((doc) => isBilled(doc) && isIn(doc.createdOn, span))
      .map((doc) => signOf(doc) * atHome(round2(doc.sub - doc.off), doc)),
  );
  const expenses = book.expenses
    .filter((expense) => isIn(expense.spentOn, span))
    .map((expense) => ({ ...expense, amount: round2(expense.amount - expense.tax) }));
  const costs = CATEGORIES.map((category) => ({
    category,
    amount: sumExpenses(expenses.filter((expense) => expense.category === category)),
  })).filter(({ amount }) => amount > 0);
  const spent = sumExpenses(expenses);
  return { income, costs, spent, profit: round2(income - spent) };
}

export type TaxReturn = { rates: { rate: number; on: number; tax: number }[]; charged: number; paid: number; due: number };
/** What the tax return asks: the tax charged at each rate, the tax paid, and the difference. */
export function taxReturn(book: Book, span: Span): TaxReturn {
  const rates = new Map<number, { on: number; tax: number }>();
  for (const doc of book.documents) {
    if (!isBilled(doc) || !isIn(doc.createdOn, span)) continue;
    for (const { rate, on, tax } of taxesOf(doc.items, doc.discount)) {
      const so = rates.get(rate) ?? { on: 0, tax: 0 };
      rates.set(rate, { on: so.on + signOf(doc) * atHome(on, doc), tax: so.tax + signOf(doc) * atHome(tax, doc) });
    }
  }
  const rows = [...rates].map(([rate, { on, tax }]) => ({ rate, on: round2(on), tax: round2(tax) })).toSorted((a, b) => b.rate - a.rate);
  const charged = addUp(rows.map(({ tax }) => tax));
  const paid = addUp(book.expenses.filter((expense) => isIn(expense.spentOn, span)).map((expense) => atHome(expense.tax, expense)));
  return { rates: rows, charged, paid, due: round2(charged - paid) };
}

/** The spans reports are read by, ending today or with the period before. */
export const SPANS = ['month', 'quarter', 'year', 'lastMonth', 'lastQuarter', 'lastYear'] as const;
export type SpanName = (typeof SPANS)[number];
export function spanOf(name: SpanName, today: string): Span {
  const date = parseDay(today);
  const [year, month] = [date.getFullYear(), date.getMonth()];
  const quarter = Math.floor(month / 3) * 3;
  const span = (from: Date, to: Date): Span => ({ from: toDay(from), to: toDay(to) });
  switch (name) {
    case 'month':
      return span(new Date(year, month, 1), new Date(year, month + 1, 0));
    case 'lastMonth':
      return span(new Date(year, month - 1, 1), new Date(year, month, 0));
    case 'quarter':
      return span(new Date(year, quarter, 1), new Date(year, quarter + 3, 0));
    case 'lastQuarter':
      return span(new Date(year, quarter - 3, 1), new Date(year, quarter, 0));
    case 'year':
      return span(new Date(year, 0, 1), new Date(year, 11, 31));
    default:
      return span(new Date(year - 1, 0, 1), new Date(year - 1, 11, 31));
  }
}
