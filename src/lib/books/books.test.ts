import { describe, expect, it } from 'vite-plus/test';

import type { Book, Client, Doc, Payment } from '@app-types';

import {
  aging,
  byMonth,
  dueStep,
  duesOf,
  expectedOn,
  forecast,
  habitsOf,
  inWords,
  matchBank,
  nextDates,
  profit,
  readAmount,
  readCsv,
  readQuickEntry,
  readStatement,
  shownStatus,
  spanOf,
  sumsOf,
  taxesOf,
  taxReturn,
  writeCsv,
} from '.';

const TODAY = '2027-03-15';
const line = (name: string, quantity: number, price: number, tax = 0) => ({ name, quantity, price, tax });

const doc = (change: Partial<Doc> = {}): Doc => {
  const base: Doc = {
    id: 'one',
    kind: 'invoice',
    code: 'RT3080',
    status: 'sent',
    clientId: 'alex',
    client: { name: 'Alex Grim' },
    sender: {},
    createdOn: '2027-03-01',
    dueOn: '2027-03-31',
    description: '',
    currency: 'GBP',
    rate: 1,
    items: [line('Design', 1, 100)],
    discount: null,
    notes: '',
    instalments: null,
    language: 'en',
    sourceId: null,
    token: 't',
    scheduleId: null,
    scheduleOn: null,
    answer: null,
    sub: 0,
    off: 0,
    tax: 0,
    total: 0,
    paid: 0,
    sentAt: null,
    viewedAt: null,
    createdAt: '2027-03-01T10:00:00Z',
    ...change,
  };
  return { ...base, ...sumsOf(base.items, base.discount), ...(change.total !== undefined && { total: change.total }) };
};
const client = (id: string, name: string): Client => ({
  id,
  name,
  email: '',
  phone: '',
  street: '',
  city: '',
  postCode: '',
  country: '',
  taxId: '',
  currency: 'GBP',
  language: 'en',
  note: '',
  isArchived: false,
  createdAt: '',
});
const payment = (documentId: string, paidOn: string, amount: number, method: Payment['method'] = 'transfer'): Payment => ({
  id: `${documentId}-${paidOn}`,
  documentId,
  paidOn,
  amount,
  method,
  reference: '',
  creditId: null,
  createdAt: '',
});
const book = (change: Partial<Book> = {}): Book => ({
  settings: {
    sender: {},
    logo: '',
    color: '#7c5dfa',
    paper: 'classic',
    currency: 'GBP',
    rates: {},
    tax: 0,
    terms: 30,
    notes: '',
    numbering: 'letters',
    nextNumbers: {},
    lateFee: 0,
  },
  events: [],
  clients: [client('alex', 'Alex Grim'), client('nile', 'Nile Bank'), client('adam', 'محمد عادل')],
  products: [],
  documents: [],
  payments: [],
  schedules: [],
  projects: [],
  entries: [],
  expenses: [],
  ...change,
});

describe('sums', () => {
  it('take a discount off every line in proportion, before its tax', () => {
    expect(sumsOf([line('a', 1, 100, 20), line('b', 1, 100, 0)], { kind: 'percent', value: 10 })).toEqual({
      sub: 200,
      off: 20,
      tax: 18,
      total: 198,
    });
    expect(sumsOf([line('a', 2, 50, 14)], { kind: 'amount', value: 500 })).toEqual({ sub: 100, off: 100, tax: 0, total: 0 });
  });

  it('round each line to the penny, half away from zero', () => {
    expect(sumsOf([line('a', 1.5, 0.33), line('b', 1, 1.005)], null).sub).toBe(1.51);
    expect(sumsOf([], null)).toEqual({ sub: 0, off: 0, tax: 0, total: 0 });
  });

  it('name the tax at each rate, and agree with the whole', () => {
    const items = [line('a', 3, 33.33, 20), line('b', 1, 10, 5), line('c', 1, 7.77, 20)];
    const discount = { kind: 'percent', value: 7.5 } as const;
    const taxes = taxesOf(items, discount);
    expect(taxes.map(({ rate }) => rate)).toEqual([20, 5]);
    expect(taxes.reduce((sum, { tax }) => sum + tax, 0)).toBeCloseTo(sumsOf(items, discount).tax, 2);
  });
});

describe('an amount in words', () => {
  it('reads as English is written on a cheque', () => {
    expect(inWords(1800.9, 'GBP', 'en')).toBe('One thousand, eight hundred pounds and ninety pence only');
    expect(inWords(1, 'USD', 'en')).toBe('One US dollar only');
    expect(inWords(2_000_015.01, 'EUR', 'en')).toBe('Two million and fifteen euros and one cent only');
  });

  it('counts in Arabic as its grammar asks', () => {
    expect(inWords(1, 'EGP', 'ar')).toBe('فقط جنيه مصري واحد لا غير');
    expect(inWords(2, 'EGP', 'ar')).toBe('فقط جنيهان مصريان لا غير');
    expect(inWords(5, 'EGP', 'ar')).toBe('فقط خمسة جنيهات مصرية لا غير');
    expect(inWords(11, 'SAR', 'ar')).toBe('فقط أحد عشر ريالًا سعوديًا لا غير');
    expect(inWords(100, 'EGP', 'ar')).toBe('فقط مائة جنيه مصري لا غير');
    expect(inWords(1850.75, 'EGP', 'ar')).toBe('فقط ألف وثمانمائة وخمسون جنيهًا مصريًا وخمسة وسبعون قرشًا لا غير');
    expect(inWords(12_003, 'EGP', 'ar')).toBe('فقط اثنا عشر ألفًا وثلاثة جنيهات مصرية لا غير');
    expect(inWords(0.03, 'SAR', 'ar')).toBe('فقط ثلاث هللات لا غير');
  });
});

describe('what an invoice shows', () => {
  it('follows the money and the day', () => {
    expect(shownStatus(doc(), TODAY)).toBe('pending');
    expect(shownStatus(doc({ paid: 40 }), TODAY)).toBe('part');
    expect(shownStatus(doc({ dueOn: '2027-03-14' }), TODAY)).toBe('overdue');
    expect(shownStatus(doc({ dueOn: '2027-03-15' }), TODAY)).toBe('pending');
    expect(shownStatus(doc({ dueOn: '2027-03-01', paid: 100 }), TODAY)).toBe('paid');
    expect(shownStatus(doc({ kind: 'quote', dueOn: '2027-03-01' }), TODAY)).toBe('expired');
    expect(shownStatus(doc({ kind: 'quote', status: 'accepted', dueOn: '2027-03-01' }), TODAY)).toBe('accepted');
  });

  it('covers the first part first, and gives the last the odd pennies', () => {
    const parts = [
      { on: '2027-05-01', share: 33.33 },
      { on: '2027-03-01', share: 33.33 },
      { on: '2027-04-01', share: 33.34 },
    ];
    const split = doc({ instalments: parts, items: [line('x', 1, 100.01)], paid: 40 });
    const dues = duesOf(split);
    expect(dues.map(({ on }) => on)).toEqual(['2027-03-01', '2027-04-01', '2027-05-01']);
    expect(dues.reduce((sum, { amount }) => sum + amount, 0)).toBeCloseTo(100.01, 2);
    expect(dues[0].left).toBe(0);
    // The first part is covered, so the one that is due next is not late yet.
    expect(shownStatus(split, TODAY)).toBe('part');
    expect(shownStatus({ ...split, paid: 10 }, TODAY)).toBe('overdue');
  });
});

describe('quick entry', () => {
  const read = (text: string) => readQuickEntry(text, book().clients, { tax: 0 });

  it('reads what it would be said', () => {
    expect(read('3 days design at 400 and hosting 240 for Alex Grim, due in 14 days, 20% tax')).toEqual({
      items: [line('Design, days', 3, 400, 20), line('Hosting', 1, 240, 20)],
      client: expect.objectContaining({ id: 'alex' }),
      newClient: undefined,
      terms: 14,
      discount: undefined,
      currency: undefined,
    });
  });

  it('knows a client by the first name, and says when there is none', () => {
    expect(read('logo $1,500 to alex').client?.id).toBe('alex');
    expect(read('logo $1,500 to alex').currency).toBe('USD');
    expect(read('Logo 900 for Blue Door Studio')).toMatchObject({ newClient: 'Blue Door Studio', items: [line('Logo', 1, 900)] });
  });

  it('takes a discount, and x for times', () => {
    expect(read('banner 2 x 150, 10% off')).toMatchObject({ items: [line('Banner', 2, 150)], discount: { kind: 'percent', value: 10 } });
    expect(read('shoot 800, discount 50')).toMatchObject({ discount: { kind: 'amount', value: 50 } });
  });

  it('reads Arabic, its digits too', () => {
    expect(read('تصميم لوجو ١٥٠٠ جنيه، استضافة ٣ شهور ب ٢٠٠ لـ محمد عادل خلال ١٤ يوم ضريبة ١٤٪')).toMatchObject({
      items: [line('تصميم لوجو', 1, 1500, 14), line('استضافة شهور', 3, 200, 14)],
      client: { id: 'adam' },
      terms: 14,
      currency: 'EGP',
    });
  });

  it('makes nothing of nothing', () => {
    expect(read('hello there').items).toEqual([]);
    expect(read('').items).toEqual([]);
  });
});

describe('bills that make themselves', () => {
  it('come back to the 31st after February', () => {
    const plan = { every: 'month', anchor: 31, nextOn: '2027-01-31', untilOn: '2027-05-01' } as const;
    expect(nextDates(plan, 9)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });
  it('step over the end of a year', () => {
    expect(dueStep('2027-11-15', { every: 'quarter', anchor: 15 })).toBe('2028-02-15');
    expect(dueStep('2028-02-29', { every: 'year', anchor: 29 })).toBe('2029-02-28');
    expect(dueStep('2027-12-28', { every: 'week', anchor: 28 })).toBe('2028-01-04');
  });
});

describe('the forecast', () => {
  const settled = [
    doc({ id: 'a', dueOn: '2027-01-10', paid: 100 }),
    doc({ id: 'b', dueOn: '2027-02-10', paid: 100 }),
    doc({ id: 'c', dueOn: '2027-04-01' }),
  ];
  const payments = [payment('a', '2027-01-20', 100), payment('b', '2027-02-20', 100)];

  it('expects each client to pay as late as they usually do', () => {
    const known = book({ documents: settled, payments });
    expect(habitsOf(known).get('alex')).toEqual({ delay: 10, from: 2, onTime: 0 });
    const weeks = forecast(known, TODAY);
    expect(weeks.find(({ invoices }) => invoices.length)?.invoices[0]).toMatchObject({ on: '2027-04-11', amount: 100 });
  });

  it('gives a week to those who are later than ever', () => {
    expect(expectedOn('2027-01-01', { delay: 3, from: 4, onTime: 0.5 }, TODAY)).toBe('2027-03-22');
  });
});

describe('reports', () => {
  const known = book({
    documents: [
      doc({ id: 'a', createdOn: '2027-02-02', dueOn: '2027-02-10', items: [line('x', 1, 100, 20)], paid: 50 }),
      doc({ id: 'b', createdOn: '2027-03-02', currency: 'USD', rate: 0.5, items: [line('x', 1, 200, 0)] }),
      doc({ id: 'c', kind: 'credit', createdOn: '2027-03-03', items: [line('x', 1, 10, 20)] }),
      doc({ id: 'd', status: 'draft', createdOn: '2027-03-03' }),
      doc({ id: 'e', kind: 'quote', createdOn: '2027-03-03' }),
    ],
    payments: [payment('a', '2027-03-01', 38), payment('a', '2027-03-03', 12, 'credit')],
    expenses: [
      {
        id: 'x',
        spentOn: '2027-03-05',
        vendor: 'V',
        category: 'software',
        amount: 12,
        tax: 2,
        currency: 'GBP',
        rate: 1,
        note: '',
        clientId: null,
        isBillable: false,
        documentId: null,
        createdAt: '',
      },
    ],
  });

  it('count invoices less credit notes, in the home currency, and only money as money', () => {
    expect(byMonth(known, ['2027-02', '2027-03'])).toEqual([
      { month: '2027-02', billed: 120, received: 0, spent: 0 },
      { month: '2027-03', billed: 88, received: 38, spent: 12 },
    ]);
  });
  it('leave tax out of profit', () => {
    expect(profit(known, spanOf('quarter', TODAY))).toMatchObject({ income: 190, spent: 10, profit: 180 });
  });
  it('work out the tax to hand over', () => {
    expect(taxReturn(known, spanOf('quarter', TODAY))).toMatchObject({ charged: 18, paid: 2, due: 16 });
  });
  it('sort what is owed by how late it is', () => {
    const ages = aging(known, '2027-03-15');
    expect(ages.to60.amount).toBe(70);
    expect(ages.notDue.amount).toBe(100);
  });
  it('know the quarter before, over the new year', () => {
    expect(spanOf('lastQuarter', '2027-02-01')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(spanOf('lastMonth', '2027-03-31')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });
});

describe('a bank statement', () => {
  it('is read whichever way the bank writes it', () => {
    expect(
      readStatement('Account 12-34\nDate,Description,Amount\n31/01/2027,"GRIM, A RT3080","1,800.90"\n01/02/2027,COFFEE,-3.20'),
    ).toEqual([{ on: '2027-01-31', amount: 1800.9, text: 'GRIM, A RT3080' }]);
    expect(readStatement('التاريخ;البيان;دائن;مدين\n2027-02-01;تحويل من النيل;1.500,00;')).toEqual([
      { on: '2027-02-01', amount: 1500, text: 'تحويل من النيل' },
    ]);
    expect(readStatement('Date\tPayee\tAmount\n01/31/2027\tA\t5')[0].on).toBe('2027-01-31');
  });

  it('understands every way of writing an amount', () => {
    expect(['1,800.90', '1.800,90', '£20', '(45.00)', '1,500', '', 'n/a'].map(readAmount)).toEqual([
      1800.9,
      1800.9,
      20,
      -45,
      1500,
      null,
      null,
    ]);
  });

  it('sets each payment beside its invoice, once', () => {
    const known = book({
      documents: [doc({ id: 'a', code: 'RT3080' }), doc({ id: 'b', code: 'XM9141', client: { name: 'Nile Bank' }, clientId: 'nile' })],
    });
    const matches = matchBank(
      [
        { on: '2027-03-20', amount: 100, text: 'TRF NILE BANK' },
        { on: '2027-03-21', amount: 100, text: 'FT rt3080' },
        { on: '2027-03-22', amount: 100, text: 'someone' },
        { on: '2027-03-22', amount: 7, text: 'RT3080' },
      ],
      known,
    );
    expect(matches.map((match) => match.doc?.id ?? null)).toEqual(['b', 'a', null, null]);
  });
});

describe('CSV', () => {
  it('comes back as it went, and can’t start a formula', () => {
    const rows = [
      ['Name', 'Note'],
      ['Smith, "Al"', 'two\nlines'],
    ];
    expect(readCsv(writeCsv(rows))).toEqual(rows);
    expect(writeCsv([['=1+1']])).toContain("'=1+1");
  });
});
