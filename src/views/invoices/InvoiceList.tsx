import { type FC, lazy, Suspense, useState } from 'react';

import { parseAsArrayOf, parseAsStringLiteral, useQueryState } from 'nuqs';

import { Skeleton } from '@components/ui';
import { Conditional } from '@components/utils';

import type { InvoiceStatus } from '@app-types';

import { KitLink } from '@contexts';
import { useInvoicesQuery } from '@hooks/queries';
import { useAppTranslation, useAuth } from '@hooks/shared';

import { AddIcon } from '@assets/icons';
import { INVOICE_STATUSES } from '@constants';
import { FULL_ROUTES_PATH } from '@routes';

import { InvoiceNotice } from './InvoiceNotice';
import { InvoiceRow } from './InvoiceRow';
import { PillButton } from './PillButton';
import { StatusFilter } from './StatusFilter';

// The form loads when it is first wanted, not with the list.
const InvoiceDrawer = lazy(() => import('./form/InvoiceDrawer'));

const COUNT_KEY = { draft: 'list.countDraft', pending: 'list.countPending', paid: 'list.countPaid' } as const;

const countKey = (statuses: InvoiceStatus[]) => (statuses.length === 1 ? COUNT_KEY[statuses[0]] : 'list.count');

export const InvoiceList: FC = () => {
  const { t } = useAppTranslation('invoices');
  const { isAuthed } = useAuth();
  const { data: invoices = [], isPending, isError, refetch } = useInvoicesQuery();
  const [statuses, setStatuses] = useQueryState('status', parseAsArrayOf(parseAsStringLiteral(INVOICE_STATUSES)).withDefault([]));
  const [isCreating, setIsCreating] = useState(false);
  const [hasOpenedForm, setHasOpenedForm] = useState(false);

  const shown = statuses.length ? invoices.filter((invoice) => statuses.includes(invoice.status)) : invoices;
  const count = shown.length;
  const isReady = !isPending && !isError;

  const handleNew = () => {
    setHasOpenedForm(true);
    setIsCreating(true);
  };

  return (
    <div className="invoice-column tablet:pt-15.25 desktop:pt-19.25 pt-8 pb-16">
      <header className="flex items-start justify-between gap-4">
        <div className="tablet:pt-px pt-1">
          <h1 className="type-title text-fg">{t('title')}</h1>
          <p className="type-line text-fg-muted tablet:mt-1.5 mt-0.75" aria-live="polite">
            <Conditional.If condition={isReady}>
              <span className="tablet:inline hidden">{count ? t(countKey(statuses), { count }) : t('list.none')}</span>
              <span className="tablet:hidden">{count ? t('list.countShort', { count }) : t('list.none')}</span>
            </Conditional.If>
          </p>
        </div>

        <div className="tablet:gap-10 flex items-center gap-4">
          <StatusFilter value={statuses} onChange={(next) => void setStatuses(next)} />
          <PillButton onClick={handleNew} className="tablet:h-12 tablet:gap-4 tablet:ps-2 tablet:pe-4.25 h-11 gap-2 ps-1.5 pe-3.75">
            <span className="flex size-8 items-center justify-center rounded-full bg-white">
              <AddIcon className="text-brand" />
            </span>
            <span className="tablet:inline hidden">{t('list.new')}</span>
            <span className="tablet:hidden">{t('list.newShort')}</span>
          </PillButton>
        </div>
      </header>

      <div className="tablet:mt-13.75 desktop:mt-16 mt-8">
        <Conditional>
          <Conditional.If condition={isPending}>
            <div className="flex flex-col gap-4">
              {['first', 'second', 'third', 'fourth'].map((row) => (
                <Skeleton key={row} className="rounded-panel tablet:h-18 h-33.5" />
              ))}
            </div>
          </Conditional.If>
          <Conditional.If condition={isError}>
            <InvoiceNotice title={t('list.failedTitle')} hint={t('list.failedHint')}>
              <PillButton look="quiet" onClick={() => void refetch()}>
                {t('list.retry')}
              </PillButton>
            </InvoiceNotice>
          </Conditional.If>
          <Conditional.If condition={!count && !!invoices.length}>
            <InvoiceNotice title={t('list.noMatchTitle')} hint={t('list.noMatchHint')}>
              <PillButton look="quiet" onClick={() => void setStatuses([])}>
                {t('list.clear')}
              </PillButton>
            </InvoiceNotice>
          </Conditional.If>
          <Conditional.If condition={!count}>
            <div className="tablet:pt-20 desktop:pt-16.25 pt-18">
              <InvoiceNotice title={t('list.emptyTitle')} hint={t('list.emptyHint', { button: t('list.new') })} />
            </div>
          </Conditional.If>
          <Conditional.Else>
            <ul className="flex flex-col gap-4">
              {shown.map((invoice) => (
                <InvoiceRow key={invoice.id} invoice={invoice} />
              ))}
            </ul>
          </Conditional.Else>
        </Conditional>

        <Conditional.If condition={!isAuthed && isReady}>
          <p className="type-prose text-fg-muted mt-8 text-center text-balance">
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
          <InvoiceDrawer open={isCreating} onOpenChange={setIsCreating} />
        </Suspense>
      </Conditional.If>
    </div>
  );
};
