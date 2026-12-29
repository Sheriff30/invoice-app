import { type FC, lazy, Suspense, useState } from 'react';

import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';

import { Conditional } from '@components/utils';

import type { Doc, ShownStatus } from '@app-types';
import { shownStatus, STATUSES } from '@books';

import { KitLink, useBook } from '@contexts';
import { useAppTranslation, useAuth } from '@hooks/shared';

import { AddIcon } from '@assets/icons';
import { FULL_ROUTES_PATH } from '@routes';

import { Search } from 'lucide-react';

import { DocRow } from './DocRow';
import { InvoiceNotice } from './InvoiceNotice';
import { PillButton } from './PillButton';
import { QuickEntry } from './QuickEntry';
import { StatusFilter } from './StatusFilter';

// The form loads when it is first wanted, not with the list.
const DocDrawer = lazy(() => import('./form/DocDrawer'));

const COUNT_KEY: Partial<Record<ShownStatus, 'list.countDraft' | 'list.countPending' | 'list.countPaid'>> = {
  draft: 'list.countDraft',
  pending: 'list.countPending',
  paid: 'list.countPaid',
};
const A_PAGE = 20;
const plain = (text: string) => text.toLowerCase();

const isLike = (doc: Doc, wanted: string) =>
  [doc.code, doc.client.name, doc.client.email, doc.description, ...doc.items.map((item) => item.name), doc.total.toFixed(2)].some((text) =>
    plain(text ?? '').includes(wanted),
  );

export const DocList: FC<{ kind: 'invoice' | 'quote' }> = ({ kind }) => {
  const { t } = useAppTranslation('invoices');
  const { t: tBooks } = useAppTranslation('books');
  const { isAuthed } = useAuth();
  const { book, today } = useBook();
  const [chosen, setChosen] = useQueryState('status', parseAsArrayOf(parseAsStringLiteral(STATUSES[kind])).withDefault([]));
  const [wanted, setWanted] = useQueryState('q', parseAsString.withDefault('').withOptions({ throttleMs: 200 }));
  const [most, setMost] = useState(A_PAGE);
  const [isCreating, setIsCreating] = useState(false);
  const [hasOpenedForm, setHasOpenedForm] = useState(false);

  const all = book.documents.filter((doc) => doc.kind === kind || (kind === 'invoice' && doc.kind === 'credit'));
  const words = plain(wanted.replace('#', '').trim());
  const found = words ? all.filter((doc) => isLike(doc, words)) : all;
  const counts = Map.groupBy(found, (doc) => shownStatus(doc, today));
  const shown = chosen.length ? found.filter((doc) => chosen.includes(shownStatus(doc, today))) : found;
  const count = shown.length;
  const countKey = kind === 'invoice' ? (chosen.length === 1 && COUNT_KEY[chosen[0]]) || 'list.count' : 'list.countQuotes';

  const handleNew = () => {
    setHasOpenedForm(true);
    setIsCreating(true);
  };
  const handleClear = () => {
    void setChosen([]);
    void setWanted('');
  };

  return (
    <div className="invoice-column tablet:pt-15.25 desktop:pt-19.25 pt-8 pb-16">
      <header className="flex items-start justify-between gap-4">
        <div className="tablet:pt-px pt-1">
          <h1 className="type-title text-fg">{t(kind === 'quote' ? 'titleQuotes' : 'title')}</h1>
          <p className="type-line text-fg-muted tablet:mt-1.5 mt-0.75" aria-live="polite">
            <span className="tablet:inline hidden">{count ? t(countKey, { count }) : t('list.none')}</span>
            <span className="tablet:hidden">
              {count ? t(kind === 'quote' ? 'list.countQuotes' : 'list.countShort', { count }) : t('list.none')}
            </span>
          </p>
        </div>

        <div className="tablet:gap-10 flex items-center gap-4">
          <StatusFilter statuses={STATUSES[kind]} counts={counts} value={chosen} onChange={(next) => void setChosen(next)} />
          <PillButton onClick={handleNew} className="tablet:h-12 tablet:gap-4 tablet:ps-2 tablet:pe-4.25 h-11 gap-2 ps-1.5 pe-3.75">
            <span className="flex size-8 items-center justify-center rounded-full bg-white">
              <AddIcon className="text-brand" />
            </span>
            <span className="tablet:inline hidden">{t(kind === 'quote' ? 'list.newQuote' : 'list.new')}</span>
            <span className="tablet:hidden">{t('list.newShort')}</span>
          </PillButton>
        </div>
      </header>

      <div className="tablet:mt-13.75 mt-8 flex flex-col gap-4">
        <QuickEntry kind={kind} />
        <label className="text-label focus-within:text-brand mt-2 mb-1 flex h-8 items-center gap-3 px-1 transition-colors">
          <Search aria-hidden className="size-4 shrink-0" strokeWidth={2} />
          <span className="sr-only">{tBooks('search.label')}</span>
          <input
            type="search"
            value={wanted}
            dir="auto"
            placeholder={tBooks('search.placeholder')}
            onChange={(event) => void setWanted(event.target.value)}
            className="type-body text-fg placeholder:text-label h-full min-w-0 grow bg-transparent outline-none"
          />
        </label>

        <Conditional>
          <Conditional.If condition={!count && all.length > 0}>
            <InvoiceNotice title={t('list.noMatchTitle')} hint={t('list.noMatchHint')}>
              <PillButton look="quiet" onClick={handleClear}>
                {t('list.clear')}
              </PillButton>
            </InvoiceNotice>
          </Conditional.If>
          <Conditional.If condition={!count}>
            <div className="tablet:pt-20 desktop:pt-16.25 pt-18">
              <InvoiceNotice
                title={t('list.emptyTitle')}
                hint={t('list.emptyHint', { button: t(kind === 'quote' ? 'list.newQuote' : 'list.new') })}
              />
            </div>
          </Conditional.If>
          <Conditional.Else>
            <ul className="flex flex-col gap-4">
              {shown.slice(0, most).map((doc) => (
                <DocRow key={doc.id} doc={doc} />
              ))}
            </ul>
          </Conditional.Else>
        </Conditional>
        <Conditional.If condition={count > most}>
          <PillButton look="quiet" onClick={() => setMost(most + A_PAGE)} className="mx-auto mt-4">
            {tBooks('more', { count: count - most })}
          </PillButton>
        </Conditional.If>

        <Conditional.If condition={!isAuthed}>
          <p className="type-prose text-fg-muted mt-4 text-center text-balance">
            {t('list.demoNote')}{' '}
            <KitLink href={FULL_ROUTES_PATH.AUTH.SIGN_UP} className="text-brand focus-ring rounded-sm font-bold hover:underline">
              {t('list.demoLink')}
            </KitLink>
            .
          </p>
        </Conditional.If>
      </div>

      <Conditional.If condition={hasOpenedForm}>
        <Suspense>
          <DocDrawer open={isCreating} onOpenChange={setIsCreating} kind={kind} />
        </Suspense>
      </Conditional.If>
    </div>
  );
};
