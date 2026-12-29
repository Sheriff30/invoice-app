import type { ElementType } from 'react';

import {
  ChartColumn,
  ChartNoAxesCombined,
  FileSignature,
  Landmark,
  ReceiptText,
  Repeat2,
  Settings2,
  Timer,
  UsersRound,
  WalletCards,
} from 'lucide-react';

import { blockNav } from '../blocks';

export type AppMenu = {
  id: string;
  path: string;
  name?: string;
  group?: string;
  permission?: string;
  permissions?: string[];
  roles?: string[];
  icon: ElementType;
  /** The label's translation key, when it isn't `nav:<id>` (a block's entries use `block-<id>:nav.<id>`). */
  labelKey?: string;
  submenu?: AppMenu[];
};

export const FULL_ROUTES_PATH = {
  HOME: {
    INDEX: '/',
    DASHBOARD: '/',
  },
  AUTH: {
    INDEX: '/auth',
    LOGIN: '/auth/login',
    SIGN_UP: '/auth/sign-up',
    RESET_PASSWORD: '/reset-password',
    FORGOT_PASSWORD: '/auth/forgot-password',
  },
  INVOICES: {
    VIEW: '/invoice',
  },
  BOOKS: {
    OVERVIEW: '/overview',
    QUOTES: '/quotes',
    REPEAT: '/repeat',
    CLIENTS: '/clients',
    TIME: '/time',
    EXPENSES: '/expenses',
    BANK: '/bank',
    REPORTS: '/reports',
    SETTINGS: '/settings',
  },
  /** What a client opens: a document's own address. */
  SHARED: '/d',
  ROOT: {
    INDEX: '..',
  },
} as const;

/** Flattened route map used by breadcrumb/navigation helpers. */
export const PLAIN_ROUTES = FULL_ROUTES_PATH;

/** Sidebar and command-palette entries. The label comes from `nav.json` by `id`. */
const BASE_MENU: AppMenu[] = [
  { id: 'overview', path: FULL_ROUTES_PATH.BOOKS.OVERVIEW, icon: ChartNoAxesCombined },
  { id: 'invoices', path: FULL_ROUTES_PATH.HOME.INDEX, icon: ReceiptText },
  { id: 'quotes', path: FULL_ROUTES_PATH.BOOKS.QUOTES, icon: FileSignature },
  { id: 'repeat', path: FULL_ROUTES_PATH.BOOKS.REPEAT, icon: Repeat2 },
  { id: 'clients', path: FULL_ROUTES_PATH.BOOKS.CLIENTS, icon: UsersRound },
  { id: 'time', path: FULL_ROUTES_PATH.BOOKS.TIME, icon: Timer },
  { id: 'expenses', path: FULL_ROUTES_PATH.BOOKS.EXPENSES, icon: WalletCards },
  { id: 'bank', path: FULL_ROUTES_PATH.BOOKS.BANK, icon: Landmark },
  { id: 'reports', path: FULL_ROUTES_PATH.BOOKS.REPORTS, icon: ChartColumn },
  { id: 'settings', path: FULL_ROUTES_PATH.BOOKS.SETTINGS, icon: Settings2 },
];

/** The app's own entries, then those of the blocks added with kit:add. */
export const APP_MENU: AppMenu[] = [...BASE_MENU, ...blockNav];
