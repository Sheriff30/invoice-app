import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';

import { AppLayout, AuthGuard, AuthLayout, BookGate, ErrorBoundary } from '@layouts';

import { appBlockRoutes, bareBlockRoutes, BlockErrorElement } from '../blocks';
import InvoicesPage from '@pages/invoices/InvoicesPage';

import { FULL_ROUTES_PATH } from './routes';
import { NotFound } from './RoutePlaceholders';

const LoginPage = lazy(() => import('@pages/auth/LoginPage'));

const InvoicePage = lazy(() => import('@pages/invoices/InvoicePage'));
const OverviewPage = lazy(() => import('@pages/books/OverviewPage'));
const QuotesPage = lazy(() => import('@pages/books/QuotesPage'));
const RepeatPage = lazy(() => import('@pages/books/RepeatPage'));
const ClientsPage = lazy(() => import('@pages/books/ClientsPage'));
const ClientPage = lazy(() => import('@pages/books/ClientPage'));
const TimePage = lazy(() => import('@pages/books/TimePage'));
const ExpensesPage = lazy(() => import('@pages/books/ExpensesPage'));
const BankPage = lazy(() => import('@pages/books/BankPage'));
const ReportsPage = lazy(() => import('@pages/books/ReportsPage'));
const SettingsPage = lazy(() => import('@pages/books/SettingsPage'));
const SharedPage = lazy(() => import('@pages/shared/SharedPage'));
const ResetPasswordPage = lazy(() => import('@pages/auth/ResetPasswordPage'));
const SignUpPage = lazy(() => import('@pages/auth/SignUpPage'));
const ForgotPasswordPage = lazy(() => import('@pages/auth/ForgotPasswordPage'));

// A block's error page (kit:add system-pages) replaces the kit's when one is added; it loads only when a route fails.
const RouteError = BlockErrorElement ?? ErrorBoundary;

export const router = createBrowserRouter([
  // The invoices: a visitor's demo, or the signed-in person's own. The layout waits for each page, so the bar stays put.
  {
    element: <AppLayout />,
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
    children: [
      {
        element: <BookGate />,
        children: [
          { path: FULL_ROUTES_PATH.HOME.INDEX, element: <InvoicesPage /> },
          { path: `${FULL_ROUTES_PATH.INVOICES.VIEW}/:code`, element: <InvoicePage /> },
          { path: FULL_ROUTES_PATH.BOOKS.OVERVIEW, element: <OverviewPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.QUOTES, element: <QuotesPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.REPEAT, element: <RepeatPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.CLIENTS, element: <ClientsPage /> },
          { path: `${FULL_ROUTES_PATH.BOOKS.CLIENTS}/:id`, element: <ClientPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.TIME, element: <TimePage /> },
          { path: FULL_ROUTES_PATH.BOOKS.EXPENSES, element: <ExpensesPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.BANK, element: <BankPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.REPORTS, element: <ReportsPage /> },
          { path: FULL_ROUTES_PATH.BOOKS.SETTINGS, element: <SettingsPage /> },
        ],
      },
      { element: <AuthGuard />, children: appBlockRoutes },
    ],
  },

  // A document as its client opens it: no bar, no account.
  {
    path: `${FULL_ROUTES_PATH.SHARED}/:token`,
    element: (
      <Suspense>
        <SharedPage />
      </Suspense>
    ),
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
  },

  // Outside the sign-in layout, which would send the session in the email's link straight on to the app.
  {
    path: FULL_ROUTES_PATH.AUTH.RESET_PASSWORD,
    element: (
      <Suspense>
        <ResetPasswordPage />
      </Suspense>
    ),
  },

  // Sign in and password reset; a signed-in visitor is sent on to ?next= or the dashboard
  {
    path: FULL_ROUTES_PATH.AUTH.INDEX,
    element: <AuthLayout />,
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
    children: [
      {
        path: FULL_ROUTES_PATH.AUTH.LOGIN,
        element: (
          <Suspense>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: FULL_ROUTES_PATH.AUTH.SIGN_UP,
        element: (
          <Suspense>
            <SignUpPage />
          </Suspense>
        ),
      },
      {
        path: FULL_ROUTES_PATH.AUTH.FORGOT_PASSWORD,
        element: (
          <Suspense>
            <ForgotPasswordPage />
          </Suspense>
        ),
      },
    ],
  },

  // Blocks' pages without the app shell; a block's 404 comes before the one below, so it wins. The pathless parent
  // gives them the error page (e.g. when their chunk fails to load).
  {
    errorElement: (
      <Suspense>
        <RouteError />
      </Suspense>
    ),
    children: bareBlockRoutes,
  },

  // Catch-all 404
  {
    path: '*',
    element: <NotFound />,
  },
]);
