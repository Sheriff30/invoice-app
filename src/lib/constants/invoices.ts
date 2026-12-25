import type { Currency, InvoiceStatus } from '@app-types';

export const INVOICE_STATUSES: readonly InvoiceStatus[] = ['draft', 'pending', 'paid'];

export const PAYMENT_TERMS = [1, 7, 14, 30] as const;

export const CURRENCIES: readonly Currency[] = ['GBP', 'USD', 'EUR', 'EGP', 'SAR', 'AED'];

export const DEFAULT_CURRENCY: Currency = 'GBP';

export const CURRENCY_STORAGE_KEY = 'invoice-currency';
