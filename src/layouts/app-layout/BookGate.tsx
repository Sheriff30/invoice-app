import type { FC } from 'react';
import { Outlet } from 'react-router';

import { Skeleton } from '@components/ui';
import { Conditional } from '@components/utils';

import { BookProvider } from '@contexts';
import { useBookQuery } from '@hooks/queries';
import { useAppTranslation, useNow } from '@hooks/shared';

import { toDay } from '@utils';

import { InvoiceNotice } from '@views/invoices/InvoiceNotice';
import { PillButton } from '@views/invoices/PillButton';

/** Reads the books once for every page under it. */
export const BookGate: FC = () => {
  const { t } = useAppTranslation('invoices');
  const { data: book, isError, refetch } = useBookQuery();
  const today = toDay(useNow());

  if (book)
    return (
      <BookProvider book={book} today={today}>
        <Outlet />
      </BookProvider>
    );

  return (
    <div className="invoice-column tablet:pt-15.25 desktop:pt-19.25 pt-8 pb-16">
      <Conditional>
        <Conditional.If condition={isError}>
          <InvoiceNotice title={t('list.failedTitle')} hint={t('list.failedHint')}>
            <PillButton look="quiet" onClick={() => void refetch()}>
              {t('list.retry')}
            </PillButton>
          </InvoiceNotice>
        </Conditional.If>
        <Conditional.Else>
          <div className="flex flex-col gap-4">
            <Skeleton className="rounded-panel mb-8 h-12 w-48" />
            {['first', 'second', 'third', 'fourth'].map((row) => (
              <Skeleton key={row} className="rounded-panel tablet:h-18 h-33.5" />
            ))}
          </div>
        </Conditional.Else>
      </Conditional>
    </div>
  );
};
