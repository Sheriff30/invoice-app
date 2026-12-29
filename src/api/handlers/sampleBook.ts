import type { Book, Client, Currency, Doc, DocEvent, Entry, Expense, ExpenseCategory, Line, Party, Payment, Project } from '@app-types';
import { daysBetween, sumsOf } from '@books';
import { DEMO_TOKEN, EMPTY_SETTINGS, SAMPLE_INVOICES } from '@constants';
import { addDays } from '@utils';

/** The same numbers every time, so the samples are the same for everyone. */
const seeded = (seed: number) => () => {
  seed = (seed * 16_807) % 2_147_483_647;
  return seed / 2_147_483_647;
};

const SENDER: Partial<Party> = {
  name: 'Union Studio',
  email: 'hello@union.studio',
  phone: '+44 20 7946 0181',
  street: '19 Union Terrace',
  city: 'London',
  postCode: 'E1 3EZ',
  country: 'United Kingdom',
  taxId: 'GB 402 8816 73',
  bank: 'Union Studio\nSort code 04-00-04\nAccount 1234 5678',
};

/** Who works with the studio, how late they tend to pay, and what they buy. */
const REGULARS: {
  id: string;
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  postCode: string;
  country: string;
  currency: Currency;
  habit: number;
  language?: 'ar';
  every: number;
  work: [string, number, number][];
}[] = [
  {
    id: 'harbour',
    name: 'Harbour Coffee',
    email: 'accounts@harbour.coffee',
    phone: '+44 7700 900112',
    street: '12 Quay Street',
    city: 'Bristol',
    postCode: 'BS1 4DJ',
    country: 'United Kingdom',
    currency: 'GBP',
    habit: -2,
    every: 32,
    work: [
      ['Packaging design', 1, 1450],
      ['Menu boards', 3, 180],
      ['Photography, half a day', 1, 520],
    ],
  },
  {
    id: 'northline',
    name: 'Northline Cycles',
    email: 'pay@northline.cc',
    phone: '+44 7700 900245',
    street: '3 Mill Lane',
    city: 'Leeds',
    postCode: 'LS1 5PW',
    country: 'United Kingdom',
    currency: 'GBP',
    habit: 11,
    every: 41,
    work: [
      ['Shop website, monthly care', 1, 640],
      ['Product pages', 6, 95],
      ['Frame decals', 1, 780],
    ],
  },
  {
    id: 'atlas',
    name: 'Atlas Freight',
    email: 'ap@atlasfreight.com',
    phone: '+1 555 0134',
    street: '400 Harbor Blvd',
    city: 'Oakland',
    postCode: '94607',
    country: 'United States of America',
    currency: 'USD',
    habit: 19,
    every: 58,
    work: [
      ['Tracking dashboard, design', 5, 720],
      ['Icon set', 1, 1100],
    ],
  },
  {
    id: 'nile',
    name: 'شركة النيل للتوريدات',
    email: 'hesabat@nile-supplies.eg',
    phone: '+20 100 000 0147',
    street: '14 شارع طلعت حرب',
    city: 'القاهرة',
    postCode: '11511',
    country: 'مصر',
    currency: 'EGP',
    habit: 5,
    language: 'ar',
    every: 74,
    work: [
      ['تصميم الهوية البصرية', 1, 48_000],
      ['تصميم كتالوج المنتجات', 2, 14_500],
    ],
  },
  {
    id: 'kestrel',
    name: 'Kestrel Books',
    email: 'office@kestrelbooks.co.uk',
    phone: '+44 7700 900871',
    street: '27 Abbey Row',
    city: 'Cambridge',
    postCode: 'CB5 6EG',
    country: 'United Kingdom',
    currency: 'GBP',
    habit: 0,
    every: 47,
    work: [
      ['Book cover', 2, 460],
      ['Autumn catalogue', 1, 1280],
    ],
  },
];

/** The design's own invoices, brought to the present: days before today, and how long they had. */
const DESIGN: Record<string, { ago: number; terms: number; paid?: number }> = {
  RT3080: { ago: 34, terms: 30, paid: 1 },
  XM9141: { ago: 11, terms: 30 },
  RG0314: { ago: 52, terms: 30, paid: 1 },
  RT2080: { ago: 38, terms: 14 },
  AA1449: { ago: 24, terms: 30, paid: 0.5 },
  TY9141: { ago: 9, terms: 30 },
  FV2353: { ago: 1, terms: 14 },
};

const RATES: Record<Currency, number> = { GBP: 1, USD: 0.75, EUR: 0.86, EGP: 0.0155, SAR: 0.2, AED: 0.204 };
const slug = (name: string) => name.toLowerCase().replaceAll(/[^a-z]+/g, '-');

const EXPENSES: [string, ExpenseCategory, number, number, string][] = [
  ['Figma', 'software', 45, 28, 'Three seats'],
  ['Adobe', 'software', 56.98, 30, ''],
  ['Union Terrace Lettings', 'office', 850, 30, 'Studio rent'],
  ['LNER', 'travel', 74.5, 47, 'Leeds and back'],
  ['Paper & Ink', 'marketing', 132, 83, 'Printed samples'],
  ['Bank charges', 'fees', 12.5, 30, ''],
  ['Omar Farid', 'people', 600, 61, 'Illustration'],
];

/** A studio's last fourteen months, ending today: enough for the reports to have something to say. */
export function sampleBook(today: string): Book {
  const random = seeded(20_270_101);
  const at = (day: string, hour: number) =>
    `${day}T${String(hour).padStart(2, '0')}:${String(Math.floor(random() * 60)).padStart(2, '0')}:00.000Z`;
  const documents: Doc[] = [];
  const payments: Payment[] = [];
  const events: Omit<DocEvent, 'id'>[] = [];

  const clients: Client[] = [
    ...SAMPLE_INVOICES.map(({ client }) => ({
      ...client,
      id: slug(client.name),
      phone: '',
      currency: 'GBP' as const,
      language: 'en' as const,
    })),
    ...REGULARS.map(({ habit: _, every: _every, work: _work, language = 'en' as const, ...client }) => ({ ...client, language })),
  ].map((client) => ({ ...client, taxId: '', note: '', isArchived: false, createdAt: at(addDays(today, -430), 9) }));

  const partyOf = (id: string): Partial<Party> => {
    const { name, email, phone, street, city, postCode, country } = clients.find((client) => client.id === id)!;
    return { name, email, phone, street, city, postCode, country };
  };
  const say = (
    documentId: string,
    what: DocEvent['what'],
    when: string,
    detail: DocEvent['detail'] = {},
    isTheirs = false,
    isSeen = true,
  ) => events.push({ documentId, what, detail, isTheirs, isSeen, at: when });

  const add = (doc: Pick<Doc, 'code' | 'clientId' | 'createdOn' | 'dueOn' | 'items'> & Partial<Doc>): Doc => {
    const id = `sample-${doc.code}`;
    const isSent = (doc.status ?? 'sent') !== 'draft';
    const made: Doc = {
      kind: 'invoice',
      status: 'sent',
      client: partyOf(doc.clientId ?? ''),
      sender: SENDER,
      description: '',
      currency: 'GBP',
      rate: RATES[doc.currency ?? 'GBP'],
      discount: null,
      notes: '',
      instalments: null,
      language: 'en',
      sourceId: null,
      scheduleId: null,
      scheduleOn: null,
      answer: null,
      paid: 0,
      ...doc,
      ...sumsOf(doc.items, doc.discount ?? null),
      id,
      token: `${DEMO_TOKEN}${doc.code.toLowerCase()}`,
      createdAt: at(doc.createdOn, 9),
      sentAt: isSent ? at(doc.createdOn, 10) : null,
      viewedAt: isSent && daysBetween(doc.createdOn, today) > 1 ? at(addDays(doc.createdOn, 1), 11) : null,
    };
    documents.push(made);
    say(id, 'created', made.createdAt);
    if (made.sentAt) say(id, 'sent', made.sentAt);
    if (made.viewedAt) say(id, 'viewed', made.viewedAt, {}, true);
    return made;
  };
  const pay = (doc: Doc, on: string, amount: number, method: Payment['method'] = 'transfer') => {
    payments.push({
      id: `${doc.id}-${payments.length}`,
      documentId: doc.id,
      paidOn: on,
      amount,
      method,
      reference: '',
      creditId: null,
      createdAt: at(on, 14),
    });
    doc.paid = Number((doc.paid + amount).toFixed(2));
    say(doc.id, 'paid', at(on, 14), { amount, method });
  };

  for (const { code, client, items, description, status } of SAMPLE_INVOICES) {
    const { ago, terms, paid } = DESIGN[code];
    const createdOn = addDays(today, -ago);
    const doc = add({
      code,
      clientId: slug(client.name),
      description,
      createdOn,
      dueOn: addDays(createdOn, terms),
      items: items.map((item) => ({ ...item, tax: 0 })),
      status: status === 'draft' ? 'draft' : 'sent',
    });
    if (paid)
      pay(doc, addDays(createdOn, Math.min(ago - 1, terms - 4)), Number((doc.total * paid).toFixed(2)), paid === 1 ? 'transfer' : 'card');
  }
  say('sample-RT2080', 'reminded', at(addDays(today, -8), 9), { how: 'email' });

  let number = 1000;
  for (const { id, currency, habit, every, work, language } of REGULARS) {
    for (let ago = 420 - Math.floor(random() * 30); ago > 6; ago -= every + Math.floor(random() * 9)) {
      number += 1 + Math.floor(random() * 7);
      const createdOn = addDays(today, -ago);
      const items: Line[] = work
        .filter((_, index) => index === 0 || random() > 0.45)
        .map(([name, quantity, price]) => ({ name, quantity, price, tax: currency === 'GBP' ? 20 : currency === 'EGP' ? 14 : 0 }));
      const doc = add({
        code: `US${number}`,
        clientId: id,
        currency,
        createdOn,
        dueOn: addDays(createdOn, 30),
        items,
        description: items[0].name,
        language: language ?? 'en',
        discount: random() > 0.85 ? { kind: 'percent', value: 5 } : null,
      });
      const paidOn = addDays(doc.dueOn, habit + Math.floor(random() * 7) - 3);
      if (paidOn < today) pay(doc, paidOn, doc.total, random() > 0.8 ? 'card' : 'transfer');
    }
  }

  const quote = add({
    kind: 'quote',
    code: 'QA2041',
    clientId: 'harbour',
    createdOn: addDays(today, -3),
    dueOn: addDays(today, 18),
    description: 'Second shop, signs and menus',
    items: [
      { name: 'Shop front sign', quantity: 1, price: 2400, tax: 20 },
      { name: 'Menu boards', quantity: 4, price: 180, tax: 20 },
      { name: 'Window lettering', quantity: 1, price: 390, tax: 20 },
    ],
    notes: 'Fitting is included. Work starts within two weeks of your signature.',
  });
  const accepted = add({
    kind: 'quote',
    code: 'QA2036',
    clientId: 'kestrel',
    createdOn: addDays(today, -16),
    dueOn: addDays(today, 5),
    status: 'accepted',
    description: 'Spring catalogue',
    items: [{ name: 'Catalogue, 48 pages', quantity: 1, price: 1980, tax: 20 }],
  });
  accepted.answer = {
    isYes: true,
    name: 'David Marsh',
    signature:
      'M40 100 C60 40 80 40 84 96 C90 130 110 60 126 70 C140 80 128 110 150 98 L172 60 C176 100 188 110 206 86 C220 66 230 74 236 92 C244 110 262 96 290 84 L330 80'.replaceAll(
        'C',
        'L',
      ),
    reason: '',
    at: at(addDays(today, -1), 15),
  };
  say(accepted.id, 'accepted', accepted.answer.at, { name: 'David Marsh' }, true, false);
  say('sample-TY9141', 'asked', at(today, 7), { body: 'Could you add our purchase order number, PO-7731?' }, true, false);
  say(quote.id, 'viewed', at(today, 8), {}, true, false);
  add({
    kind: 'quote',
    code: 'QA2019',
    clientId: 'atlas',
    currency: 'USD',
    createdOn: addDays(today, -60),
    dueOn: addDays(today, -30),
    status: 'declined',
    description: 'Driver app, first design',
    items: [{ name: 'Driver app, design', quantity: 12, price: 720, tax: 0 }],
  }).answer = { isYes: false, name: 'Marcus Webb', signature: '', reason: 'Budget moved to next year.', at: at(addDays(today, -41), 16) };

  const projects: Project[] = [
    {
      id: 'p-site',
      clientId: 'northline',
      name: 'Shop website',
      rate: 85,
      currency: 'GBP',
      color: 0,
      budgetHours: 40,
      isDone: false,
      createdAt: at(addDays(today, -40), 9),
    },
    {
      id: 'p-track',
      clientId: 'atlas',
      name: 'Tracking dashboard',
      rate: 110,
      currency: 'USD',
      color: 2,
      budgetHours: 60,
      isDone: false,
      createdAt: at(addDays(today, -30), 9),
    },
    {
      id: 'p-book',
      clientId: 'kestrel',
      name: 'Spring catalogue',
      rate: 75,
      currency: 'GBP',
      color: 3,
      budgetHours: 24,
      isDone: false,
      createdAt: at(addDays(today, -12), 9),
    },
  ];
  const NOTES: Record<string, string[]> = {
    'p-site': ['Product pages', 'Basket and checkout', 'Fixes after testing'],
    'p-track': ['Map view', 'Call with the team', 'Tables and filters'],
    'p-book': ['Page grid', 'Choosing photos', 'First chapter'],
  };
  const entries: Entry[] = [];
  for (let ago = 20; ago >= 0; ago -= 1) {
    const workedOn = addDays(today, -ago);
    const weekday = new Date(workedOn).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    for (const { id } of projects.filter(() => random() > 0.4)) {
      entries.unshift({
        id: `e-${entries.length}`,
        projectId: id,
        note: NOTES[id][Math.floor(random() * 3)],
        workedOn,
        minutes: 45 + Math.floor(random() * 15) * 15,
        startedAt: null,
        documentId: null,
        createdAt: at(workedOn, 17),
      });
    }
  }

  const expenses: Expense[] = EXPENSES.flatMap(([vendor, category, amount, every, noted], which) =>
    Array.from({ length: Math.floor(420 / every) }, (_, index): Expense => {
      const spentOn = addDays(today, -(index * every + which * 3 + 1));
      const hasTax = !['people', 'fees', 'travel'].includes(category);
      return {
        id: `x-${which}-${index}`,
        spentOn,
        vendor,
        category,
        amount,
        tax: hasTax ? Number((amount / 6).toFixed(2)) : 0,
        currency: 'GBP',
        rate: 1,
        note: noted,
        clientId: vendor === 'LNER' ? 'northline' : null,
        isBillable: vendor === 'LNER' && index === 0,
        documentId: null,
        createdAt: at(spentOn, 12),
      };
    }),
  ).toSorted((a, b) => (a.spentOn < b.spentOn ? 1 : -1));

  const care = addDays(today, 6);
  return {
    settings: { ...EMPTY_SETTINGS, sender: SENDER, rates: RATES, tax: 20, notes: 'Thank you for working with us.', lateFee: 2 },
    clients: clients.toSorted((a, b) => a.name.localeCompare(b.name)),
    products: [
      ['Design, one day', 480],
      ['Design, one hour', 85],
      ['Logo', 1500],
      ['Business cards, artwork', 160],
      ['Website care, one month', 640],
      ['Photography, half a day', 520],
    ].map(([name, price], index) => ({
      id: `item-${index}`,
      name: String(name),
      price: Number(price),
      tax: 20,
      createdAt: at(addDays(today, -400), 9),
    })),
    documents: documents.toSorted((a, b) => (a.createdOn < b.createdOn ? 1 : -1)),
    payments: payments.toSorted((a, b) => (a.paidOn < b.paidOn ? 1 : -1)),
    schedules: [
      {
        id: 's-care',
        clientId: 'northline',
        template: {
          client: partyOf('northline'),
          sender: SENDER,
          description: 'Website care',
          currency: 'GBP',
          rate: 1,
          items: [{ name: 'Website care, one month', quantity: 1, price: 640, tax: 20 }],
          discount: null,
          notes: '',
          language: 'en',
          terms: 14,
        },
        every: 'month',
        anchor: Number(care.slice(8)),
        nextOn: care,
        untilOn: null,
        isOn: true,
        isSent: true,
        made: 9,
        createdAt: at(addDays(today, -280), 9),
      },
    ],
    projects,
    entries,
    expenses,
    events: events
      .toSorted((a, b) => (a.at < b.at ? -1 : 1))
      .map((event, index) => ({ ...event, id: index + 1 }))
      .toReversed(),
  };
}
