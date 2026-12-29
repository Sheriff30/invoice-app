import type { FC } from 'react';

import { Conditional } from '@components/utils';

import type { Doc } from '@app-types';
import { daysLate, leftOf, nextDue, shownStatus } from '@books';

import { KitLink, useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { ArrowNextIcon } from '@assets/icons';
import { cn, formatDay, formatPrice } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { InvoiceCode } from './InvoiceCode';
import { StatusBadge } from './StatusBadge';

export const DocRow: FC<{ doc: Doc }> = ({ doc }) => {
  const { t, currentLanguage } = useAppTranslation('invoices');
  const { today } = useBook();
  const { code, client, total, currency } = doc;
  const status = shownStatus(doc, today);
  const late = daysLate(doc, today);
  const due = nextDue(doc)?.on ?? doc.dueOn;
  const dueLabel = doc.kind === 'quote' ? t('list.until') : t('list.due');

  return (
    <li>
      <KitLink
        href={`${FULL_ROUTES_PATH.INVOICES.VIEW}/${code}`}
        className={cn(
          'bg-surface shadow-panel rounded-panel hover:border-brand focus-ring grid min-h-33.5 grid-cols-2 content-start border border-transparent px-5.75 py-6 transition-colors',
          'tablet:h-18 tablet:grid-cols-row-tablet desktop:grid-cols-row tablet:content-center tablet:items-center tablet:pt-0.5 tablet:pb-0 tablet:min-h-0 desktop:ps-7.75 desktop:pe-5.25',
          status === 'void' && 'opacity-60',
        )}
      >
        <InvoiceCode code={code} className="type-strong text-fg justify-self-start" />
        <span className={cn('type-line tablet:row-auto tablet:mt-0 row-start-2 mt-6', late ? 'text-danger' : 'text-fg-muted')}>
          <Conditional>
            <Conditional.If condition={doc.kind === 'credit'}>{t('kind.credit')}</Conditional.If>
            <Conditional.If condition={late > 0}>{t('list.late', { count: late })}</Conditional.If>
            <Conditional.Else>
              {dueLabel} <span className="ms-0.5">{formatDay(due, currentLanguage)}</span>
            </Conditional.Else>
          </Conditional>
        </span>
        <span className="type-line text-client tablet:text-start tablet:col-auto tablet:row-auto col-start-2 row-start-1 truncate pe-0.5 text-end">
          <bdi>{client.name || t('list.noClient')}</bdi>
        </span>
        <span className="type-strong text-fg tablet:row-auto tablet:mt-0 tablet:text-end row-start-3 mt-3.5 text-start">
          {formatPrice(total, currency, currentLanguage)}
          <Conditional.If condition={doc.paid > 0 && doc.paid < total}>
            <span className="type-line text-fg-muted mt-1.5 block">
              {t('list.left', { amount: formatPrice(leftOf(doc), currency, currentLanguage) })}
            </span>
          </Conditional.If>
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
