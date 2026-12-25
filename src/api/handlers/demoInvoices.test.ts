// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vite-plus/test';

import { SAMPLE_INVOICES } from '@constants';

import { demoInvoices, resetDemoInvoices } from './demoInvoices';

beforeEach(() => localStorage.clear());

describe('the demo', () => {
  it('starts with the samples and keeps what is done to them', async () => {
    const [first] = await demoInvoices.getAll();
    expect(await demoInvoices.getAll()).toHaveLength(SAMPLE_INVOICES.length);
    const created = await demoInvoices.create({ ...first, createdOn: '2026-01-31', terms: 30 }, 'draft');
    expect(created).toMatchObject({ status: 'draft', dueOn: '2026-03-02', total: first.total });
    expect(created.id).not.toBe(first.id);
    expect(created.code).not.toBe(first.code);
    expect((await demoInvoices.getAll())[0].id).toBe(created.id);
    await demoInvoices.remove(first.id);
    expect((await demoInvoices.markAsPaid(created.id)).status).toBe('paid');
    expect(await demoInvoices.getAll()).toHaveLength(SAMPLE_INVOICES.length);
  });

  it('can be put back as it was', async () => {
    await demoInvoices.remove(SAMPLE_INVOICES[0].id);
    resetDemoInvoices();
    expect(await demoInvoices.getAll()).toEqual(SAMPLE_INVOICES);
  });
});
