import { Suspense } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';

import { Spinner } from '@components/ui';

import { Toaster } from '@components/shared';

import { useAppTranslation } from '@hooks/shared';

import { NavBar } from './NavBar';

/** The app's frame: the bar beside the page (above it on smaller screens), then the page. */
export default function AppLayout() {
  const { t } = useAppTranslation('invoices');

  return (
    <>
      <Toaster />
      <a
        href="#main"
        className="bg-brand focus-ring sr-only z-50 px-4 py-3 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t('nav.skip')}
      </a>
      <NavBar />
      <main id="main" tabIndex={-1} className="tablet:pt-20 desktop:pt-0 pt-18 outline-none print:pt-0">
        <Suspense
          fallback={
            <div className="flex h-dvh items-center justify-center">
              <Spinner size="lg" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
        <p lang="en" dir="ltr" className="text-fg-muted px-6 pb-8 text-center text-sm print:hidden">
          Made with love by Sherif Fouad
        </p>
      </main>
      <ScrollRestoration />
    </>
  );
}
