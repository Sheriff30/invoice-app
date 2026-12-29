import type { FC } from 'react';
import { useLocation } from 'react-router';

import { Tooltip } from '@components/ui';
import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useBookQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';
import { APP_MENU, FULL_ROUTES_PATH } from '@routes';

/** An open invoice is still under Invoices, and an open client under Clients. */
const isUnder = (pathname: string, path: string) =>
  path === FULL_ROUTES_PATH.HOME.INDEX
    ? pathname === path || pathname.startsWith(FULL_ROUTES_PATH.INVOICES.VIEW)
    : pathname === path || pathname.startsWith(`${path}/`);

/** The pages of the books: icons down the side of a wide window, words in the menu of a narrow one. */
export const NavLinks: FC<{ look: 'icons' | 'words'; onGo?: () => void }> = ({ look, onGo }) => {
  const { t } = useAppTranslation('nav');
  const { t: tBooks } = useAppTranslation('books');
  const { pathname } = useLocation();
  const { data: book } = useBookQuery();
  const news = book?.events.filter((event) => !event.isSeen).length ?? 0;

  return (
    <ul className={cn('flex flex-col', look === 'icons' ? 'items-center gap-0.5' : 'gap-1')}>
      {APP_MENU.map(({ id, path, icon: Icon }) => {
        const isHere = isUnder(pathname, path);
        const hasNews = id === 'overview' && news > 0;
        const link = (
          <KitLink
            href={path}
            aria-current={isHere ? 'page' : undefined}
            onClick={onGo}
            className={cn(
              'focus-ring relative flex items-center transition-colors',
              look === 'icons' && 'size-10 justify-center rounded-full',
              look === 'icons' && (isHere ? 'bg-brand text-white' : 'text-nav-icon hover:text-nav-icon-hover'),
              look === 'words' && 'type-strong h-12 gap-4 rounded-lg px-4',
              look === 'words' && (isHere ? 'bg-brand text-white' : 'text-fg hover:bg-quiet'),
            )}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            <span className={cn(look === 'icons' && 'sr-only')}>{t(id as 'invoices')}</span>
            <Conditional.If condition={hasNews}>
              <span
                className={cn(
                  'bg-danger size-2.5 rounded-full',
                  look === 'icons' && 'border-nav absolute end-1 top-1 box-content border-2',
                )}
              >
                <span className="sr-only">{tBooks('overview.news', { count: news })}</span>
              </span>
            </Conditional.If>
          </KitLink>
        );
        return (
          <li key={id}>
            <Conditional>
              <Conditional.If condition={look === 'icons'}>
                <Tooltip content={t(id as 'invoices')} side="right">
                  {link}
                </Tooltip>
              </Conditional.If>
              <Conditional.Else>{link}</Conditional.Else>
            </Conditional>
          </li>
        );
      })}
    </ul>
  );
};
