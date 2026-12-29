import type { Settings, TableName } from '@app-types';

import { DEFAULT_CURRENCY } from './invoices';
import paperColors from './paperColors.json';

/** What a business may print its paper in. Stored with its settings, so these are data and not the app's own look. */
export const PAPER_COLORS: string[] = paperColors;

export const TABLES: TableName[] = ['clients', 'products', 'documents', 'payments', 'schedules', 'projects', 'entries', 'expenses'];

export const EMPTY_SETTINGS: Settings = {
  sender: {},
  logo: '',
  color: paperColors[0],
  paper: 'classic',
  currency: DEFAULT_CURRENCY,
  rates: {},
  tax: 0,
  terms: 30,
  notes: '',
  numbering: 'letters',
  nextNumbers: {},
  lateFee: 0,
};

/** A demo document's address begins with this: it lives in the browser, not in the database. */
export const DEMO_TOKEN = 'demo-';
export const PAY_METHODS = ['transfer', 'card', 'cash', 'cheque', 'wallet'] as const;
export const LANGUAGE_NAMES = { en: 'English', ar: 'العربية' } as const;
