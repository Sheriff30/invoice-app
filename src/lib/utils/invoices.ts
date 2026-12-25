import type { Currency, InvoiceItem } from '@app-types';
import { LANGUAGES } from '@constants';

const SYMBOLS: Record<Currency, { en: string; ar: string }> = {
  GBP: { en: '£', ar: '£' },
  USD: { en: '$', ar: '$' },
  EUR: { en: '€', ar: '€' },
  EGP: { en: 'EGP', ar: 'ج.م' },
  SAR: { en: 'SAR', ar: 'ر.س' },
  AED: { en: 'AED', ar: 'د.إ' },
};

const NBSP = '\u00a0';
// Unicode isolates: the symbol keeps its side of the number in a right-to-left sentence.
const LTR = '\u2066';
const RTL = '\u2067';
const END = '\u2069';

const amountFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "1,800.90", with Western digits in every language. */
export const formatAmount = (amount: number) => amountFormat.format(amount);

/** "£ 1,800.90", as the design writes it; an Arabic currency's name follows the number in Arabic. */
export const formatPrice = (amount: number, currency: Currency, language: string) => {
  const isArabic = language === LANGUAGES.AR;
  const symbol = SYMBOLS[currency][isArabic ? 'ar' : 'en'];
  if (!isArabic) return `${symbol}${NBSP}${formatAmount(amount)}`;
  return symbol.length > 1 ? `${RTL}${formatAmount(amount)}${NBSP}${symbol}${END}` : `${LTR}${symbol}${NBSP}${formatAmount(amount)}${END}`;
};

/** To the nearest penny, half away from zero: what the database does with the same numbers. */
const toPence = (amount: number) => Math.round(Number((amount * 100).toFixed(6)));

export const itemTotal = ({ quantity, price }: Pick<InvoiceItem, 'quantity' | 'price'>) => toPence(quantity * price) / 100;

/** Each line rounds before the sum, so the lines on paper add up to the total. Matches `invoices.total_of`. */
export const invoiceTotal = (items: InvoiceItem[]) => items.reduce((sum, item) => sum + toPence(itemTotal(item)), 0) / 100;

/** `yyyy-MM-dd` as a local date; and back. Calendar days, so no time zone can move them. */
export const parseDay = (day: string) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

export const toDay = (date: Date) =>
  [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join(
    '-',
  );

export const addDays = (day: string, days: number) => {
  const date = parseDay(day);
  date.setDate(date.getDate() + days);
  return toDay(date);
};

/** "19 Aug 2021"; Arabic months are written in full, having no short form. */
export const formatDay = (day: string, language: string) => {
  const date = parseDay(day);
  const month = new Intl.DateTimeFormat(language === LANGUAGES.AR ? 'ar-EG' : 'en-US', { month: 'short' }).format(date);
  return `${String(date.getDate()).padStart(2, '0')} ${month} ${date.getFullYear()}`;
};

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A new invoice's code: two capital letters and four digits, none of `taken`. */
export const newInvoiceCode = (taken: readonly string[] = []): string => {
  const [first, second, digits] = crypto.getRandomValues(new Uint16Array(3));
  const code = `${LETTERS[first % 26]}${LETTERS[second % 26]}${String(digits % 10_000).padStart(4, '0')}`;
  return taken.includes(code) ? newInvoiceCode(taken) : code;
};
