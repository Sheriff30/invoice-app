import type { Book, Currency, Discount, Line, Settings } from '@app-types';

/** To the nearest penny, half away from zero: what the database does with the same numbers. */
export const round2 = (amount: number): number => {
  const pence = Math.round(Number((Math.abs(amount) * 100).toFixed(6)));
  return (Math.sign(amount) * pence) / 100 || 0;
};
export const addUp = (amounts: number[]): number => round2(amounts.reduce((sum, amount) => sum + amount, 0));

export const lineAmount = ({ quantity, price }: Pick<Line, 'quantity' | 'price'>): number => round2(quantity * price);

export type Sums = { sub: number; off: number; tax: number; total: number };

/** What a document comes to. The same steps as the database's `billing.sums`, which has the last word. */
export function sumsOf(items: Line[], discount: Discount | null): Sums {
  const amounts = items.map(lineAmount);
  const sub = addUp(amounts);
  let off = 0;
  if (discount && sub > 0) off = discount.kind === 'percent' ? round2((sub * discount.value) / 100) : Math.min(discount.value, sub);
  const tax = sub ? addUp(amounts.map((amount, index) => round2(((amount - (off * amount) / sub) * items[index].tax) / 100))) : 0;
  return { sub, off, tax, total: round2(sub - off + tax) };
}

/** Tax by its rate, for the foot of the paper and the return. */
export function taxesOf(items: Line[], discount: Discount | null): { rate: number; on: number; tax: number }[] {
  const { sub, off } = sumsOf(items, discount);
  const rates = new Map<number, { on: number; tax: number }>();
  if (!sub) return [];
  for (const item of items) {
    const amount = lineAmount(item);
    const net = amount - (off * amount) / sub;
    const so = rates.get(item.tax) ?? { on: 0, tax: 0 };
    rates.set(item.tax, { on: so.on + net, tax: round2(so.tax + round2((net * item.tax) / 100)) });
  }
  return [...rates].map(([rate, { on, tax }]) => ({ rate, on: round2(on), tax })).toSorted((a, b) => b.rate - a.rate);
}

/** Roughly what one of each is worth in pounds, until someone sets their own. */
const IN_POUNDS: Record<Currency, number> = { GBP: 1, USD: 0.75, EUR: 0.86, EGP: 0.0155, SAR: 0.2, AED: 0.204 };

/** What one unit of a currency is worth in the home currency today. */
export const rateOf = ({ currency: home, rates }: Pick<Settings, 'currency' | 'rates'>, currency: Currency): number =>
  currency === home ? 1 : (rates[currency] ?? Number((IN_POUNDS[currency] / IN_POUNDS[home]).toFixed(4)));

/** An amount on a document, in the home currency, at the rate it was written with. */
export const atHome = (amount: number, { rate }: { rate: number }): number => round2(amount * rate);

export const currenciesIn = (book: Book): Currency[] => [
  ...new Set([book.settings.currency, ...book.documents.map((doc) => doc.currency)]),
];
