import type { Client, Currency, Discount, Line } from '@app-types';
import { toLatinDigits } from '@utils';

export type QuickEntry = {
  items: Line[];
  client?: Client;
  /** Someone who isn't in the book yet. */
  newClient?: string;
  terms?: number;
  discount?: Discount;
  currency?: Currency;
};

const CURRENCY_WORDS: [RegExp, Currency][] = [
  [/£|\bgbp\b|إسترليني/iu, 'GBP'],
  [/\$|\busd\b|دولار/iu, 'USD'],
  [/€|\beur\b|يورو/iu, 'EUR'],
  [/\begp\b|\ble\b|جنيه|ج\.م/iu, 'EGP'],
  [/\bsar\b|ريال/iu, 'SAR'],
  [/\baed\b|درهم/iu, 'AED'],
];
const MONEY_WORDS =
  /[£$€]|\b(?:gbp|usd|eur|egp|le|sar|aed|pounds?|dollars?|euros?)\b|(?:جنيهات|جنيه|ج\.م|دولارات|دولار|يورو|ريالات|ريال|دراهم|درهم|إسترليني|مصري)/giu;
const NUMBER = String.raw`\d+(?:\.\d+)?`;
const DAYS: Record<string, number> = {
  day: 1,
  days: 1,
  week: 7,
  weeks: 7,
  month: 30,
  months: 30,
  يوم: 1,
  يوما: 1,
  يومًا: 1,
  أيام: 1,
  ايام: 1,
  أسبوع: 7,
  اسبوع: 7,
  أسابيع: 7,
  شهر: 30,
  شهور: 30,
  أشهر: 30,
};
const TERMS = new RegExp(
  String.raw`(?:\b(?:due\s+(?:in|within)|within|net|in)|خلال|بعد)\s*(\d+)?\s*(${Object.keys(DAYS).join('|')})?(?=\s|$|[,،;.])`,
  'iu',
);
const TAX = new RegExp(
  String.raw`(?:\+\s*)?(?:(?:\b(?:vat|tax)|ضريبة|ضريبه)\s*(${NUMBER})\s*[%٪]?|(${NUMBER})\s*[%٪]\s*(?:vat|tax|ضريبة|ضريبه))`,
  'iu',
);
const DISCOUNT = new RegExp(
  String.raw`(?:(?:\bdiscount|\bminus|\bless|خصم)\s*(${NUMBER})\s*([%٪])?|(${NUMBER})\s*([%٪])?\s*(?:off\b|discount\b|خصم))`,
  'iu',
);
const UNITS =
  /^(?:hours?|hrs?|days?|weeks?|months?|pages?|pcs|pieces?|units?|ساعات|ساعة|أيام|ايام|يوم|أسابيع|أسبوع|شهور|شهر|صفحات|صفحة|قطع|قطعة)$/iu;
const BRIDGES = /(?:^|\s)(?:at|@|each|x|×|\*|of|for|per|=|ب|بـ|بسعر|كل|لكل)(?=\s|$)/giu;

const tidy = (text: string) => text.replaceAll(/\s+/g, ' ').trim();
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const plain = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(/[أإآ]/g, 'ا')
    .replaceAll('ة', 'ه')
    .replaceAll('ى', 'ي');

/** "3 days design at 400" is three of them at 400; "hosting 240" is one at 240. */
function readLine(text: string, tax: number): Line | null {
  const cleaned = tidy(
    ` ${text} `
      .replaceAll(MONEY_WORDS, ' ')
      .replaceAll(/(\d)\s*[x×*]\s*(?=\d|\p{L})/giu, '$1 x ')
      .replaceAll(/(\p{L})\s*[@×*]\s*(?=\d)/giu, '$1 @ '),
  );
  const numbers = [...cleaned.matchAll(new RegExp(String.raw`(?<![\p{L}\d.])${NUMBER}(?![\p{L}\d])`, 'gu'))];
  if (!numbers.length) return null;
  const amounts = numbers.map(([number]) => Number(number));
  // With more than two, the first counts and the last is the price; the others are part of the name ("iPhone 15").
  const [quantity, price] = amounts.length > 1 ? [amounts[0], amounts.at(-1) ?? 0] : [1, amounts[0]];
  const used = amounts.length > 1 ? [numbers[0], numbers.at(-1)] : [numbers[0]];
  let name = cleaned;
  for (const match of used.toReversed()) if (match) name = `${name.slice(0, match.index)} ${name.slice(match.index + match[0].length)}`;
  const words = tidy(name.replaceAll(BRIDGES, ' ').replaceAll(BRIDGES, ' ')).split(' ').filter(Boolean);
  // "days design" reads better as "Design, days".
  if (words.length > 1 && UNITS.test(words[0])) words.splice(0, words.length, `${words.slice(1).join(' ')},`, words[0]);
  if (!quantity || !words.length) return null;
  return { name: capital(words.join(' ').slice(0, 200)), quantity, price, tax };
}

/**
 * Reads an invoice typed the way it would be said: "3 days design at 400 and hosting 240 for Alex Grim, due in 14 days,
 * 20% tax". English or Arabic. What it can't place is left out, and shown to be.
 */
export function readQuickEntry(typed: string, clients: Client[], defaults: { tax: number }): QuickEntry {
  let text = ` ${toLatinDigits(typed)
    .replaceAll(/(\d)[,٬](\d{3})(?!\d)/g, '$1$2')
    .replaceAll('٫', '.')} `;
  const take = (pattern: RegExp) => {
    const match = pattern.exec(text);
    if (match) text = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`;
    return match;
  };

  const currency = CURRENCY_WORDS.find(([pattern]) => pattern.test(text))?.[1];
  const taxed = take(TAX);
  const cut = take(DISCOUNT);
  const discount: Discount | undefined = cut
    ? { kind: (cut[2] ?? cut[4]) ? 'percent' : 'amount', value: Number(cut[1] ?? cut[3]) }
    : undefined;
  let terms: number | undefined;
  const due = TERMS.exec(text);
  if (due && (due[1] || due[2])) {
    terms = Math.min(365, Number(due[1] ?? 1) * (DAYS[(due[2] ?? 'days').toLowerCase()] ?? 1));
    take(TERMS);
  }

  // Someone in the book, by their whole name or, after "for", by the start of it.
  const flat = plain(text);
  const known: Client | undefined = clients
    .filter((client) => !client.isArchived && flat.includes(plain(client.name)))
    .toSorted((a, b) => b.name.length - a.name.length)[0];
  let client: Client | undefined = known;
  let newClient: string | undefined;
  if (known) {
    const at = flat.indexOf(plain(known.name));
    text = `${text.slice(0, at).replace(/(?:\s(?:for|to|من أجل|إلى|الى|ل|لـ)|\sل|\sلـ)\s*$/iu, ' ')} , ${text.slice(at + known.name.length)}`;
  } else {
    const named =
      /(?:\s(?:for|to|إلى|الى)\s+|\sلـ\s*|\sل(?=[^لا\s]))([\p{L}][\p{L}.&'’-]*(?:\s+[\p{L}][\p{L}.&'’-]*){0,4})\s*(?=[,،;.\n]|$)/iu.exec(
        text,
      );
    if (named) {
      const said = tidy(named[1]);
      client = clients.find((one) => !one.isArchived && plain(one.name).split(' ')[0] === plain(said));
      if (!client) newClient = said;
      text = `${text.slice(0, named.index)} , ${text.slice(named.index + named[0].length)}`;
    }
  }

  const tax = taxed ? Number(taxed[1] ?? taxed[2]) : defaults.tax;
  const items = text.split(/[,،;\n+]|\s(?:and|و)\s|\sو(?=\p{L}{3,})/iu).flatMap((part) => readLine(part, Math.min(100, tax)) ?? []);
  return { items, client, newClient, terms, discount, currency };
}
