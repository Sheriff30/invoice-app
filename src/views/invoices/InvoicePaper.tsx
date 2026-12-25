import type { FC } from 'react';

import { Conditional } from '@components/utils';

import type { Address, Invoice } from '@app-types';

import { useAppTranslation } from '@hooks/shared';

import { cn, formatDay, formatPrice, itemTotal } from '@utils';

import { InvoiceCode } from './InvoiceCode';

const AddressLines: FC<{ address: Address; className?: string }> = ({ address, className }) => (
  <address className={cn('type-body text-label not-italic', className)}>
    {[address.street, address.city, address.postCode, address.country].filter(Boolean).map((line) => (
      <span key={line} className="block">
        <bdi>{line}</bdi>
      </span>
    ))}
  </address>
);

const LABEL = 'type-line text-label';
const VALUE = 'type-strong-tall text-fg mt-3.25';

/** The invoice itself, as the client reads it: on screen and on paper. */
export const InvoicePaper: FC<{ invoice: Invoice }> = ({ invoice }) => {
  const { t, currentLanguage } = useAppTranslation('invoices');
  const { code, description, sender, client, createdOn, dueOn, items, total, currency, status } = invoice;
  const price = (amount: number) => formatPrice(amount, currency, currentLanguage);

  return (
    <article className="bg-surface shadow-panel rounded-panel tablet:p-8 desktop:p-12 p-6 print:p-0 print:shadow-none">
      <div className="tablet:flex-row tablet:justify-between tablet:gap-8 flex flex-col gap-7.5">
        <div className="tablet:pt-1.5 pt-px">
          <h1 className="flex">
            <InvoiceCode code={code} />
          </h1>
          <p className="type-line text-label tablet:mt-3 mt-1 wrap-anywhere">{description}</p>
        </div>
        <AddressLines address={sender} className="tablet:text-end tablet:pt-px" />
      </div>

      <dl className="grid-cols-parties tablet:grid-cols-parties-wide tablet:mt-6 mt-8.5 grid">
        <div>
          <dt className={LABEL}>{t('view.invoiceDate')}</dt>
          <dd className={VALUE}>{formatDay(createdOn, currentLanguage)}</dd>
          <dt className={cn(LABEL, 'mt-7.75')}>{t('view.paymentDue')}</dt>
          <dd className={VALUE}>{formatDay(dueOn, currentLanguage)}</dd>
        </div>
        <div className="min-w-0 pe-2">
          <dt className={LABEL}>{t('view.billTo')}</dt>
          <dd className={cn(VALUE, 'wrap-anywhere')}>
            <bdi>{client.name}</bdi>
          </dd>
          <dd className="mt-1.75">
            <AddressLines address={client} />
          </dd>
        </div>
        <div className="tablet:col-auto tablet:mt-0 col-span-2 mt-8.75 min-w-0">
          <dt className={LABEL}>{t('view.sentTo')}</dt>
          <dd className={cn(VALUE, 'wrap-anywhere')}>
            <bdi>{client.email}</bdi>
          </dd>
        </div>
      </dl>

      <div className="bg-surface-sunken rounded-t-panel tablet:mt-12.5 desktop:mt-11.75 tablet:px-8 tablet:pt-8.25 tablet:pb-9.75 mt-9.5 p-6 pb-5.75">
        <table className="block w-full">
          <thead className="tablet:block hidden">
            <tr className="type-body text-label grid-cols-lines grid">
              <th className="text-start font-medium">{t('view.itemName')}</th>
              <th className="text-center font-medium">{t('view.qty')}</th>
              <th className="text-end font-medium">{t('view.price')}</th>
              <th className="text-end font-medium">{t('view.total')}</th>
            </tr>
          </thead>
          <tbody className="tablet:mt-8 tablet:gap-8 flex flex-col gap-6">
            {items.map((item, index) => (
              <tr
                key={`${index}-${item.name}`}
                className="tablet:grid-cols-lines type-strong text-fg grid break-inside-avoid grid-cols-2 items-center"
              >
                <td className="tablet:leading-none min-w-0 pe-2 wrap-anywhere">
                  <bdi>{item.name}</bdi>
                  <span className="text-label tablet:hidden mt-2 block">
                    <bdi>
                      {item.quantity} x {price(item.price)}
                    </bdi>
                  </span>
                </td>
                <td className="text-label tablet:block hidden text-center">{item.quantity}</td>
                <td className="text-label tablet:block hidden text-end">{price(item.price)}</td>
                <td className="text-end">{price(itemTotal(item))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Conditional.If condition={!items.length}>
          <p className="type-line text-label">{t('view.noItems')}</p>
        </Conditional.If>
      </div>
      <div className="bg-sum rounded-b-panel tablet:px-8 flex min-h-20 break-inside-avoid items-center justify-between gap-4 px-6 text-white">
        <span className="type-body">{t(status === 'paid' ? 'view.amountPaid' : 'view.amountDue')}</span>
        <span className="type-panel-title">{price(total)}</span>
      </div>
    </article>
  );
};
