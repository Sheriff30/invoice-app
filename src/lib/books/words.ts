import type { Currency, Tongue } from '@app-types';

const ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = [
  [1_000_000_000, 'billion'],
  [1_000_000, 'million'],
  [1000, 'thousand'],
] as const;

function english(value: number): string {
  if (value < 20) return ONES[value];
  if (value < 100) return TENS[Math.floor(value / 10)] + (value % 10 ? `-${ONES[value % 10]}` : '');
  if (value < 1000) return `${ONES[Math.floor(value / 100)]} hundred${value % 100 ? ` and ${english(value % 100)}` : ''}`;
  for (const [size, name] of SCALES) {
    if (value < size) continue;
    const rest = value % size;
    return `${english(Math.floor(value / size))} ${name}${rest ? `${rest < 100 ? ' and' : ','} ${english(rest)}` : ''}`;
  }
  return '';
}

type Gender = 'm' | 'f';
/** One to ten, as they count a masculine noun and a feminine one: the two go the opposite ways from three on. */
const AR_ONES: Record<Gender, string[]> = {
  m: ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'],
  f: ['', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'],
};
const AR_TEENS: Record<Gender, string[]> = {
  m: ['أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'],
  f: ['إحدى عشرة', 'اثنتا عشرة', 'ثلاث عشرة', 'أربع عشرة', 'خمس عشرة', 'ست عشرة', 'سبع عشرة', 'ثماني عشرة', 'تسع عشرة'],
};
const AR_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

/** A noun in the forms a number asks of it: one, two, three to ten, eleven to ninety-nine, and round hundreds. */
type Noun = { one: string; two: string; few: string; many: string; round: string; gender: Gender };
const noun = (one: string, two: string, few: string, many: string, gender: Gender = 'm', round = one): Noun => ({
  one,
  two,
  few,
  many,
  round,
  gender,
});

const AR_SCALES: [number, Noun][] = [
  [1_000_000_000, noun('مليار', 'ملياران', 'مليارات', 'مليارًا')],
  [1_000_000, noun('مليون', 'مليونان', 'ملايين', 'مليونًا')],
  [1000, noun('ألف', 'ألفان', 'آلاف', 'ألفًا')],
];

function arabicUnder1000(value: number, gender: Gender): string[] {
  const parts: string[] = [];
  const rest = value % 100;
  if (value >= 100) parts.push(AR_HUNDREDS[Math.floor(value / 100)]);
  if (rest > 0 && rest <= 10) parts.push(AR_ONES[gender][rest]);
  else if (rest > 10 && rest < 20) parts.push(AR_TEENS[gender][rest - 11]);
  else if (rest) parts.push([AR_ONES[gender][rest % 10], AR_TENS[Math.floor(rest / 10)]].filter(Boolean).join(' و'));
  return parts;
}

/** A number and what it counts: "ثلاثة جنيهات", "أحد عشر جنيهًا", "مائة جنيه". */
function arabicCount(value: number, what: Noun): string {
  if (value === 1) return `${what.one} ${AR_ONES[what.gender][1]}`;
  if (value === 2) return what.two;
  const parts: string[] = [];
  let left = value;
  for (const [size, scale] of AR_SCALES) {
    const times = Math.floor(left / size);
    left %= size;
    if (times === 1) parts.push(scale.one);
    else if (times) parts.push(arabicCount(times, scale));
  }
  parts.push(...arabicUnder1000(left, what.gender));
  const last = value % 100;
  const form = last >= 3 && last <= 10 ? what.few : last >= 11 ? what.many : what.round;
  return `${parts.join(' و')} ${form}`;
}

type Names = { en: [string, string]; enPart: [string, string]; ar: Noun; arPart: Noun };
const CENT = noun('سنت', 'سنتان', 'سنتات', 'سنتًا');
const NAMES: Record<Currency, Names> = {
  GBP: {
    en: ['pound', 'pounds'],
    enPart: ['penny', 'pence'],
    ar: noun('جنيه إسترليني', 'جنيهان إسترلينيان', 'جنيهات إسترلينية', 'جنيهًا إسترلينيًا'),
    arPart: noun('بنس', 'بنسان', 'بنسات', 'بنسًا'),
  },
  USD: {
    en: ['US dollar', 'US dollars'],
    enPart: ['cent', 'cents'],
    ar: noun('دولار أمريكي', 'دولاران أمريكيان', 'دولارات أمريكية', 'دولارًا أمريكيًا'),
    arPart: CENT,
  },
  EUR: { en: ['euro', 'euros'], enPart: ['cent', 'cents'], ar: noun('يورو', 'يورو', 'يورو', 'يورو'), arPart: CENT },
  EGP: {
    en: ['Egyptian pound', 'Egyptian pounds'],
    enPart: ['piastre', 'piastres'],
    ar: noun('جنيه مصري', 'جنيهان مصريان', 'جنيهات مصرية', 'جنيهًا مصريًا'),
    arPart: noun('قرش', 'قرشان', 'قروش', 'قرشًا'),
  },
  SAR: {
    en: ['Saudi riyal', 'Saudi riyals'],
    enPart: ['halala', 'halalas'],
    ar: noun('ريال سعودي', 'ريالان سعوديان', 'ريالات سعودية', 'ريالًا سعوديًا'),
    arPart: noun('هللة', 'هللتان', 'هللات', 'هللة', 'f'),
  },
  AED: {
    en: ['UAE dirham', 'UAE dirhams'],
    enPart: ['fils', 'fils'],
    ar: noun('درهم إماراتي', 'درهمان إماراتيان', 'دراهم إماراتية', 'درهمًا إماراتيًا'),
    arPart: noun('فلس', 'فلسان', 'فلوس', 'فلسًا'),
  },
};

const MOST = 999_999_999_999;

/** An amount written out, as cheques and tax offices ask: "One thousand, eight hundred pounds and ninety pence only". */
export function inWords(amount: number, currency: Currency, tongue: Tongue): string {
  const pence = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(pence / 100);
  const part = pence % 100;
  if (!pence || whole > MOST) return '';
  const names = NAMES[currency];
  if (tongue === 'ar') {
    const said = [whole ? arabicCount(whole, names.ar) : '', part ? arabicCount(part, names.arPart) : ''].filter(Boolean).join(' و');
    return `فقط ${said} لا غير`;
  }
  const said = [
    whole ? `${english(whole)} ${names.en[whole === 1 ? 0 : 1]}` : '',
    part ? `${english(part)} ${names.enPart[part === 1 ? 0 : 1]}` : '',
  ]
    .filter(Boolean)
    .join(' and ');
  return `${said[0].toUpperCase()}${said.slice(1)} only`;
}
