import type { FC } from 'react';

import type { Invoice } from '@app-types';

import { KitLink } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { ArrowNextIcon } from '@assets/icons';
import { cn, formatDay, formatPrice } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { InvoiceCode } from './InvoiceCode';
import { StatusBadge } from './StatusBadge';

export const InvoiceRow: FC<{ invoice: Invoice }> = ({ invoice }) => {
  const { t, currentLanguage } = useAppTranslation('invoices');
  const { code, client, dueOn, total, currency, status } = invoice;

  return (
    <li>
      <KitLink
        href={`${FULL_ROUTES_PATH.INVOICES.VIEW}/${code}`}
        className={cn(
          'bg-surface shadow-panel rounded-panel hover:border-brand focus-ring grid h-33.5 grid-cols-2 content-start border border-transparent px-5.75 pt-6 transition-colors',
          'tablet:h-18 tablet:grid-cols-row-tablet desktop:grid-cols-row tablet:content-center tablet:items-center tablet:pt-0.5 desktop:ps-7.75 desktop:pe-5.25',
        )}
      >
        <InvoiceCode code={code} className="type-strong text-fg justify-self-start" />
        <span className="type-line text-fg-muted tablet:row-auto tablet:mt-0 row-start-2 mt-6">
          {t('list.due')} <span className="ms-0.5">{formatDay(dueOn, currentLanguage)}</span>
        </span>
        <span className="type-line text-client tablet:text-start tablet:col-auto tablet:row-auto col-start-2 row-start-1 truncate pe-0.5 text-end">
          <bdi>{client.name || t('list.noClient')}</bdi>
        </span>
        <span className="type-strong text-fg tablet:row-auto tablet:mt-0 tablet:text-end row-start-3 mt-3.5 text-start">
          {formatPrice(total, currency, currentLanguage)}
        </span>
        <StatusBadge
          status={status}
          className="tablet:col-auto tablet:row-auto tablet:mt-0 col-start-2 row-span-2 row-start-2 mt-6.5 justify-self-end"
        />
        <ArrowNextIcon className="text-brand tablet:block hidden justify-self-end rtl:-scale-x-100" />
      </KitLink>
    </li>
  );
};
