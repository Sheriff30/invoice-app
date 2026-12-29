import type { Book, BookStore, Client, Doc, Entry, Expense, Line, Project } from '@app-types';
import { round2 } from '@books';

import { newDoc } from '../invoices/docDefaults';

const MINUTES = 60;
export const hoursOf = (entries: Entry[]): number => round2(entries.reduce((sum, entry) => sum + entry.minutes, 0) / MINUTES);

export type Unbilled = { hours: { project: Project; entries: Entry[] }[]; expenses: Expense[]; amount: number };

/** Hours and costs that belong to a client and are on no invoice yet. */
export function unbilledOf(book: Book, clientId: string): Unbilled {
  const hours = book.projects
    .filter((project) => project.clientId === clientId)
    .map((project) => ({
      project,
      entries: book.entries.filter((entry) => entry.projectId === project.id && !entry.documentId && !entry.startedAt && entry.minutes > 0),
    }))
    .filter(({ entries }) => entries.length > 0);
  const expenses = book.expenses.filter((expense) => expense.clientId === clientId && expense.isBillable && !expense.documentId);
  const amount = round2(
    hours.reduce((sum, { project, entries }) => sum + hoursOf(entries) * project.rate, 0) +
      expenses.reduce((sum, { amount: spent }) => sum + spent, 0),
  );
  return { hours, expenses, amount };
}

/** Puts them all on a draft invoice: a line for each kind of work, and one for each cost. */
export async function billThem(store: BookStore, book: Book, today: string, client: Client, { hours, expenses }: Unbilled): Promise<Doc> {
  const { tax } = book.settings;
  const items: Line[] = [
    ...hours.flatMap(({ project, entries }) =>
      [...Map.groupBy(entries, (entry) => entry.note || project.name)].map(([note, theirs]) => ({
        name: note === project.name ? note : `${project.name}: ${note}`,
        quantity: hoursOf(theirs),
        price: project.rate,
        tax,
      })),
    ),
    // The tax that was on a cost is charged on, not charged twice.
    ...expenses.map(({ vendor, note, amount, tax: within }) => ({
      name: [vendor, note].filter(Boolean).join(', '),
      quantity: 1,
      price: round2(amount - within),
      tax,
    })),
  ];
  const currency = hours[0]?.project.currency ?? client.currency;
  const doc = await store.save('documents', {
    ...newDoc(book, today, 'invoice', client),
    currency,
    items,
    description: hours[0]?.project.name ?? '',
  });
  for (const entry of hours.flatMap(({ entries }) => entries)) await store.save('entries', { ...entry, documentId: doc.id });
  for (const expense of expenses) await store.save('expenses', { ...expense, documentId: doc.id });
  return doc;
}
