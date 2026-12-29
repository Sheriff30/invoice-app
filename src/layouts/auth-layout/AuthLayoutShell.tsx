'use client';

import { type ReactElement, type ReactNode, useEffect } from 'react';

import { Spinner } from '@components/ui';
import { LanguageSwitcher, Toaster } from '@components/shared';
import { Conditional } from '@components/utils';

import { KitLink, useKitNavigate } from '@contexts';
import { useAppTranslation, useAuth } from '@hooks/shared';

import { InvoiceLogo } from '@assets/icons';
import { FULL_ROUTES_PATH } from '@routes';

type AuthLayoutShellProps = {
  children: ReactNode;
  /** Where a signed-in visitor goes on to: a path inside this app, without a language prefix. */
  redirectTo: string;
};

/** The sign-in pages' frame. Signed in (or just signed in): it continues to `redirectTo`, keeping the frame while the app loads. */
export function AuthLayoutShell({ children, redirectTo }: AuthLayoutShellProps): ReactElement {
  const navigate = useKitNavigate();
  const { isAuthed } = useAuth();
  const { t } = useAppTranslation('invoices');

  useEffect(() => {
    if (isAuthed) navigate(redirectTo, { replace: true });
  }, [isAuthed, navigate, redirectTo]);

  return (
    <>
      <Toaster />

      <main className="auth-look bg-canvas text-fg relative flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
        <div className="absolute end-4 top-4">
          <LanguageSwitcher />
        </div>

        <KitLink
          href={FULL_ROUTES_PATH.HOME.INDEX}
          aria-label={t('nav.home')}
          className="logo-tile focus-ring rounded-drawer flex size-18 items-center justify-center text-white"
        >
          <InvoiceLogo className="relative" />
        </KitLink>

        <Conditional>
          <Conditional.If condition={isAuthed}>
            <Spinner size="lg" />
          </Conditional.If>

          <Conditional.Else>{children}</Conditional.Else>
        </Conditional>

        <p lang="en" dir="ltr" className="text-fg-muted text-center text-sm">
          Made with love by Sherif Fouad
        </p>
      </main>
    </>
  );
}
