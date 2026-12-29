import type { Book, Doc } from '@app-types';
import { toDay, toLatinDigits } from '@utils';

import { readCsv } from './csv';
import { round2 } from './money';
import { daysBetween, duesOf, isOpen, leftOf } from './status';

export type BankLine = { on: string; amount: number; text: string };
export type Match = { line: BankLine; doc: Doc | null; /** From 0 to 100. */ sureness: number; amount: number };

const HEADERS = {
  on: /date|التاريخ|تاريخ/i,
  text: /desc|detail|narrative|reference|memo|payee|counterparty|name|البيان|الوصف|تفاصيل|المرجع/i,
  credit: /credit|paid in|money in|deposit|دائن|إيداع|ايداع|وارد/i,
  amount: /amount|value|المبلغ|مبلغ|القيمة/i,
};

/** 31/01/2027, 2027-01-31, 31 Jan 2027. Where day and month could be either, `isMonthFirst` says. */
function readDay(text: string, isMonthFirst: boolean): string | null {
  const parts = /^(\d{1,4})[-/. ](\d{1,2})[-/. ](\d{1,4})/.exec(text);
  if (parts) {
    const [, a, b, c] = parts.map(Number);
    if (parts[1].length === 4) return day(a, b, c);
    const year = parts[3].length === 2 ? 2000 + c : c;
    return isMonthFirst ? day(year, a, b) : day(year, b, a);
  }
  const date = new Date(`${text} 12:00`);
  return Number.isNaN(date.getTime()) ? null : toDay(date);
}
function day(year: number, month: number, date: number): string | null {
  const made = new Date(year, month - 1, date);
  return made.getMonth() === month - 1 && made.getDate() === date ? toDay(made) : null;
}

/** "1,800.90", "1.800,90", "(45.00)", "£20" and "-20". */
export function readAmount(text: string): number | null {
  const bare = toLatinDigits(text).replaceAll(/[^\d.,()-]/g, '');
  if (!/\d/.test(bare)) return null;
  const isLess = /^\(.*\)$|-/.test(bare);
  const digits = bare.replaceAll(/[()-]/g, '');
  const point = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
  // A comma or a point with one or two digits after it is the decimal one; anything else only groups.
  const hasCents = point >= 0 && digits.length - point - 1 <= 2;
  const value = Number(
    hasCents ? `${digits.slice(0, point).replaceAll(/[.,]/g, '')}.${digits.slice(point + 1)}` : digits.replaceAll(/[.,]/g, ''),
  );
  return Number.isFinite(value) ? (isLess ? -value : value) : null;
}

/** The money that came in, from a bank's statement. Money that went out is left alone. */
export function readStatement(text: string): BankLine[] {
  const rows = readCsv(text);
  const at = rows.findIndex((row) => row.some((cell) => HEADERS.on.test(cell)) && row.length > 1);
  const header = rows[at] ?? [];
  const column = (pattern: RegExp) => header.findIndex((cell) => pattern.test(cell));
  const onAt = Math.max(column(HEADERS.on), 0);
  const creditAt = column(HEADERS.credit);
  const amountAt = creditAt >= 0 ? creditAt : column(HEADERS.amount);
  const texts = header.flatMap((cell, index) => (HEADERS.text.test(cell) && index !== onAt && index !== amountAt ? [index] : []));
  if (at < 0 || amountAt < 0) return [];
  const body = rows.slice(at + 1);
  // One date past the twelfth settles which way round they all are.
  const isMonthFirst = body.some((row) => Number(/^\d{1,2}[-/.](\d{1,2})[-/.]/.exec(row[onAt] ?? '')?.[1] ?? 0) > 12);
  return body.flatMap((row) => {
    const on = readDay(row[onAt] ?? '', isMonthFirst);
    const amount = readAmount(row[amountAt] ?? '');
    return on && amount && amount > 0
      ? [
          {
            on,
            amount,
            text: texts
              .map((index) => row[index])
              .filter(Boolean)
              .join(' '),
          },
        ]
      : [];
  });
}

const plain = (text: string) => text.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, ' ');
/** Below this it isn't worth suggesting. */
const SURE_ENOUGH = 30;

/** How likely this money is for this invoice. */
function likeness(line: BankLine, doc: Doc): number {
  const left = leftOf(doc);
  if (line.amount > left) return 0;
  const said = ` ${plain(line.text)} `;
  let score = 0;
  if (line.amount === left) score += 45;
  else if (duesOf(doc).some((due) => due.left === line.amount)) score += 40;
  if (said.includes(plain(doc.code).trim())) score += 50;
  const names = plain(doc.client.name ?? '')
    .split(' ')
    .filter((word) => word.length > 2);
  if (names.length) score += (30 * names.filter((word) => said.includes(` ${word} `)).length) / names.length;
  // Paid before it was written is unlikely; near the day it was due, likelier.
  if (line.on < doc.createdOn) score -= 40;
  else if (Math.abs(daysBetween(doc.dueOn, line.on)) <= 14) score += 8;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** Sets each payment beside the invoice it is most likely for. An invoice takes money until it is full. */
export function matchBank(lines: BankLine[], book: Book): Match[] {
  const left = new Map(book.documents.filter(isOpen).map((doc) => [doc.id, { doc, left: leftOf(doc) }]));
  const pairs = lines
    .flatMap((line) => [...left.values()].map(({ doc }) => ({ line, doc, sureness: likeness(line, doc) })))
    .filter(({ sureness }) => sureness >= SURE_ENOUGH)
    .toSorted((a, b) => b.sureness - a.sureness);
  const found = new Map<BankLine, Match>();
  for (const { line, doc, sureness } of pairs) {
    const room = left.get(doc.id);
    if (found.has(line) || !room || line.amount > room.left) continue;
    room.left = round2(room.left - line.amount);
    found.set(line, { line, doc, sureness, amount: line.amount });
  }
  return lines.map((line) => found.get(line) ?? { line, doc: null, sureness: 0, amount: line.amount });
}
