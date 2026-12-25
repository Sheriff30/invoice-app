import { describe, expect, it } from 'vite-plus/test';

import { addDays, formatDay, formatPrice, invoiceTotal, itemTotal, newInvoiceCode, toDay } from './invoices';

describe('invoice totals', () => {
  it('rounds each line to the penny before adding, half away from zero, like the database', () => {
    expect(itemTotal({ quantity: 1.5, price: 10.01 })).toBe(15.02);
    expect(itemTotal({ quantity: 1.005, price: 1 })).toBe(1.01);
    expect(
      invoiceTotal([
        { name: '', quantity: 3, price: 0.35 },
        { name: 'x', quantity: 1.5, price: 10.01 },
      ]),
    ).toBe(16.07);
  });

  it('never shows floating-point dust', () => {
    expect(invoiceTotal(Array.from({ length: 3 }, () => ({ name: 'x', quantity: 1, price: 0.1 })))).toBe(0.3);
    expect(invoiceTotal([])).toBe(0);
  });
});

describe('invoice dates', () => {
  it('adds payment terms across months and years', () => {
    expect(addDays('2026-01-31', 30)).toBe('2026-03-02');
    expect(addDays('2026-12-25', 7)).toBe('2027-01-01');
  });

  it('keeps a day the same day through a round trip', () => {
    expect(toDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('writes days as the design does, with Arabic months in Arabic', () => {
    expect(formatDay('2021-09-20', 'en')).toBe('20 Sep 2021');
    expect(formatDay('2021-10-01', 'ar')).toBe('01 أكتوبر 2021');
  });
});

describe('prices', () => {
  // Without the invisible marks that keep the symbol on its side.
  const visible = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');

  it('puts the symbol where each language expects it', () => {
    expect(visible(formatPrice(1800.9, 'GBP', 'en'))).toBe('£ 1,800.90');
    expect(visible(formatPrice(1800.9, 'GBP', 'ar'))).toBe('£ 1,800.90');
    expect(visible(formatPrice(1800.9, 'EGP', 'ar'))).toBe('1,800.90 ج.م');
  });
});

describe('invoice codes', () => {
  it('are two capital letters and four digits', () => {
    for (let i = 0; i < 200; i += 1) expect(newInvoiceCode()).toMatch(/^[A-Z]{2}\d{4}$/);
  });
});
