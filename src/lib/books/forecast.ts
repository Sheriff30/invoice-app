import type { Book, Doc } from '@app-types';
import { addDays } from '@utils';

import { addUp, atHome } from './money';
import { dueStep } from './schedule';
import { daysBetween, duesOf, isOpen } from './status';

export type Habit = {
  /** How many days after the due date they pay, on the whole; less than zero is early. */
  delay: number;
  /** How many invoices that is drawn from. */
  from: number;
  /** The share of them paid by the day. */
  onTime: number;
};

const RECENT = 12;

/** How someone has paid before. Recent invoices count for more: people change. */
function habitFrom(settled: { doc: Doc; late: number }[]): Habit | null {
  const recent = settled.toSorted((a, b) => (a.doc.dueOn < b.doc.dueOn ? 1 : -1)).slice(0, RECENT);
  if (!recent.length) return null;
  const weights = recent.map((_, index) => 0.8 ** index);
  const sum = weights.reduce((total, weight) => total + weight, 0);
  return {
    delay: Math.round(recent.reduce((total, { late }, index) => total + late * weights[index], 0) / sum),
    from: recent.length,
    onTime: recent.filter(({ late }) => late <= 0).length / recent.length,
  };
}

/** Each client's habit, and everyone's together under '' for those who have none yet. */
export function habitsOf(book: Book): Map<string, Habit> {
  const lastPaid = new Map<string, string>();
  for (const { documentId, paidOn } of book.payments) if (paidOn > (lastPaid.get(documentId) ?? '')) lastPaid.set(documentId, paidOn);
  const settled = book.documents.flatMap((doc) => {
    const paidOn = lastPaid.get(doc.id);
    return doc.kind === 'invoice' && doc.status === 'sent' && doc.paid >= doc.total && paidOn
      ? [{ doc, late: daysBetween(doc.dueOn, paidOn) }]
      : [];
  });
  const habits = new Map<string, Habit>();
  const everyone = habitFrom(settled);
  if (everyone) habits.set('', everyone);
  for (const [clientId, theirs] of Map.groupBy(settled, ({ doc }) => doc.clientId ?? '')) {
    const habit = clientId ? habitFrom(theirs) : null;
    if (habit) habits.set(clientId, habit);
  }
  return habits;
}

const LONG_AGO = 7;

/** When a part of an invoice will likely be paid: the day it is due, moved by how they usually pay. */
export function expectedOn(on: string, habit: Habit | undefined, today: string): string {
  const likely = addDays(on, habit?.delay ?? 0);
  // Later than they have ever been: a week from now is as good a guess as any.
  return likely < today ? addDays(today, LONG_AGO) : likely;
}

export type Expected = { doc: Doc; on: string; due: string; amount: number; home: number };
export type Week = { from: string; to: string; invoices: Expected[]; expected: number; planned: number };

/** The money that is likely to come in over the next weeks, invoices already out and bills that will make themselves. */
export function forecast(book: Book, today: string, weeks = 8): Week[] {
  const habits = habitsOf(book);
  const expected = book.documents.filter(isOpen).flatMap((doc) =>
    duesOf(doc)
      .filter((due) => due.left > 0)
      .map((due): Expected => ({
        doc,
        due: due.on,
        on: expectedOn(due.on, habits.get(doc.clientId ?? '') ?? habits.get(''), today),
        amount: due.left,
        home: atHome(due.left, doc),
      })),
  );
  const end = addDays(today, weeks * 7);
  const planned = book.schedules
    .filter((schedule) => schedule.isOn)
    .flatMap((schedule) => {
      const days: { on: string; home: number }[] = [];
      const { template, clientId } = schedule;
      const home = atHome(
        template.items.reduce((sum, item) => sum + item.quantity * item.price * (1 + item.tax / 100), 0),
        template,
      );
      for (let day = schedule.nextOn; day <= end && (!schedule.untilOn || day <= schedule.untilOn); day = dueStep(day, schedule))
        days.push({ on: expectedOn(addDays(day, template.terms), habits.get(clientId ?? '') ?? habits.get(''), today), home });
      return days;
    });
  return Array.from({ length: weeks }, (_, index) => {
    const from = addDays(today, index * 7);
    const to = addDays(from, 6);
    const isIn = ({ on }: { on: string }) => on >= from && on <= to;
    const invoices = expected.filter(isIn).toSorted((a, b) => (a.on < b.on ? -1 : 1));
    return {
      from,
      to,
      invoices,
      expected: addUp(invoices.map(({ home }) => home)),
      planned: addUp(planned.filter(isIn).map(({ home }) => home)),
    };
  });
}
