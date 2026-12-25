'use client';

import { useState } from 'react';

import type { Currency } from '@app-types';

import { CURRENCIES, CURRENCY_STORAGE_KEY, DEFAULT_CURRENCY } from '@constants';
import { getPersistentData, persistData } from '@utils';

/** The currency this person invoices in; an invoice keeps the one it was made with. */
export const readNewInvoiceCurrency = (): Currency => {
  const stored = getPersistentData<Currency>(CURRENCY_STORAGE_KEY);
  return stored && CURRENCIES.includes(stored) ? stored : DEFAULT_CURRENCY;
};

export function useNewInvoiceCurrency() {
  const [currency, setCurrency] = useState(readNewInvoiceCurrency);

  const choose = (next: Currency) => {
    setCurrency(next);
    try {
      persistData(CURRENCY_STORAGE_KEY, next);
    } catch {
      // Storage blocked: the choice lasts for this visit only.
    }
  };

  return [currency, choose] as const;
}
