import type { FC } from 'react';

import { Conditional } from '@components/utils';

import { KitLink, THEME_TYPES, useSetLanguage, useTheme } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { InvoiceLogo, MoonIcon, SunIcon } from '@assets/icons';
import { LANGUAGES } from '@constants';
import { FULL_ROUTES_PATH } from '@routes';

import { AccountMenu } from './AccountMenu';
import { NavLinks } from './NavLinks';
import { NavMenu } from './NavMenu';

const CONTROL =
  'text-nav-icon hover:text-nav-icon-hover focus-ring flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors';

/** The logo, the language, the theme and the account: down the side of a wide window, across the top of a narrow one. */
export const NavBar: FC = () => {
  const { t, isRTL } = useAppTranslation('invoices');
  const { t: tHeader } = useAppTranslation('header');
  const { theme, setTheme } = useTheme();
  const setLanguage = useSetLanguage();
  const isDark = theme === THEME_TYPES.DARK;

  return (
    <header className="bg-nav tablet:h-20 desktop:inset-y-0 desktop:end-auto desktop:h-auto desktop:w-25.75 desktop:flex-col desktop:rounded-e-drawer fixed inset-x-0 top-0 z-40 flex h-18 items-center print:hidden">
      <KitLink
        href={FULL_ROUTES_PATH.HOME.INDEX}
        aria-label={t('nav.home')}
        className="logo-tile rounded-e-drawer focus-ring tablet:size-20 desktop:size-25.75 flex size-18 shrink-0 items-center justify-center text-white"
      >
        <InvoiceLogo className="tablet:w-7.75 desktop:w-10 relative h-auto w-7" />
      </KitLink>

      <nav
        aria-label={t('nav.label')}
        className="desktop:block desktop:my-4 desktop:min-h-0 desktop:overflow-y-auto desktop:p-1 hidden scrollbar-none"
      >
        <NavLinks look="icons" />
      </nav>
      <NavMenu className={`${CONTROL} desktop:hidden ms-3`} />

      <div className="desktop:mt-auto desktop:mb-5.25 desktop:ms-0 desktop:me-0 desktop:flex-col tablet:me-5.5 ms-auto me-3.5 flex items-center gap-1">
        <button
          type="button"
          lang={isRTL ? LANGUAGES.EN : LANGUAGES.AR}
          aria-label={t('nav.language')}
          onClick={() => setLanguage(isRTL ? LANGUAGES.EN : LANGUAGES.AR)}
          className={`${CONTROL} type-strong`}
        >
          {t('nav.languageShort')}
        </button>
        <button
          type="button"
          aria-label={tHeader(isDark ? 'switchToLight' : 'switchToDark')}
          onClick={() => setTheme(isDark ? THEME_TYPES.LIGHT : THEME_TYPES.DARK)}
          className={CONTROL}
        >
          <Conditional>
            <Conditional.If condition={isDark}>
              <SunIcon />
            </Conditional.If>
            <Conditional.Else>
              <MoonIcon />
            </Conditional.Else>
          </Conditional>
        </button>
      </div>

      <div className="border-nav-line tablet:px-8 desktop:h-auto desktop:w-full desktop:border-s-0 desktop:border-t desktop:px-0 desktop:py-6 flex h-full items-center justify-center border-s px-6">
        <AccountMenu />
      </div>
    </header>
  );
};
