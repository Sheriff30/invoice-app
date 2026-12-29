import type { Doc, DocKind, ShownStatus } from '@app-types';

import { addUp, round2 } from './money';

const MS_A_DAY = 86_400_000;
/** From one day to another, whatever the clocks did in between. */
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / MS_A_DAY);

export const leftOf = ({ total, paid }: Pick<Doc, 'total' | 'paid'>): number => round2(total - paid);

export type Due = { on: string; amount: number; left: number };

/** What is to be paid and when, the money that came in having covered the first parts first. */
export function duesOf({ instalments, dueOn, total, paid }: Pick<Doc, 'instalments' | 'dueOn' | 'total' | 'paid'>): Due[] {
  if (!instalments) return [{ on: dueOn, amount: total, left: round2(total - paid) }];
  const parts = instalments.toSorted((a, b) => (a.on < b.on ? -1 : 1));
  let covered = paid;
  return parts.map(({ on, share }, index) => {
    // The last takes the odd pennies.
    const before = parts.slice(0, index).map((part) => round2((total * part.share) / 100));
    const amount = index === parts.length - 1 ? round2(total - addUp(before)) : round2((total * share) / 100);
    const left = Math.max(0, round2(amount - covered));
    covered = Math.max(0, round2(covered - amount));
    return { on, amount, left };
  });
}

/** The first part still owed. */
export const nextDue = (doc: Doc): Due | undefined => duesOf(doc).find((due) => due.left > 0);

export function shownStatus(doc: Doc, today: string): ShownStatus {
  if (doc.status === 'draft' || doc.status === 'void' || doc.status === 'accepted' || doc.status === 'declined') return doc.status;
  if (doc.kind === 'credit') return 'issued';
  if (doc.kind === 'quote') return doc.dueOn < today ? 'expired' : 'pending';
  if (doc.paid >= doc.total) return 'paid';
  if ((nextDue(doc)?.on ?? doc.dueOn) < today) return 'overdue';
  return doc.paid > 0 ? 'part' : 'pending';
}

/** An invoice that is out and not all paid. */
export const isOpen = (doc: Doc): boolean => doc.kind === 'invoice' && doc.status === 'sent' && doc.paid < doc.total;

/** How many days late the oldest unpaid part is; 0 when none is. */
export const daysLate = (doc: Doc, today: string): number =>
  isOpen(doc) ? Math.max(0, daysBetween(nextDue(doc)?.on ?? doc.dueOn, today)) : 0;

/** The statuses each kind can show, in the order they are filtered by. */
export const STATUSES: Record<DocKind, ShownStatus[]> = {
  invoice: ['draft', 'pending', 'part', 'overdue', 'paid', 'void'],
  quote: ['draft', 'pending', 'accepted', 'declined', 'expired', 'void'],
  credit: ['draft', 'issued', 'void'],
};
