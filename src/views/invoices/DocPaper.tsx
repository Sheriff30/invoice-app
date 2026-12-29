import type { CSSProperties, FC } from 'react';

import { QrCode, Signature } from '@components/plot';
import { Conditional } from '@components/utils';

import type { Currency, Party, Payment, Settings, SharedDoc } from '@app-types';
import { duesOf, inWords, lineAmount, taxesOf } from '@books';

import { useAppTranslation } from '@hooks/shared';

import { cn, formatDay, formatPrice } from '@utils';

import { InvoiceCode } from './InvoiceCode';

const PartyLines: FC<{ party: Partial<Party>; taxLabel: string; className?: string }> = ({ party, taxLabel, className }) => (
  <address className={cn('type-body text-label not-italic', className)}>
    {[party.street, party.city, party.postCode, party.country, party.taxId && `${taxLabel} ${party.taxId}`].filter(Boolean).map((line) => (
      <span key={line} className="block">
        <bdi>{line}</bdi>
      </span>
    ))}
  </address>
);

const LABEL = 'type-line text-label';
const VALUE = 'type-strong-tall text-fg mt-3.25';

type DocPaperProps = {
  doc: SharedDoc['document'];
  look: Pick<Settings, 'logo' | 'color' | 'paper'>;
  payments: Pick<Payment, 'paidOn' | 'amount' | 'method'>[];
  /** Where it can be opened, for the code at its foot. */
  url?: string;
};

/** The document itself, as the client reads it: on screen and on paper, in their language whatever the app's is. */
export const DocPaper: FC<DocPaperProps> = ({ doc, look, payments, url }) => {
  const { i18n } = useAppTranslation('paper');
  const { code, kind, description, sender, client, createdOn, dueOn, items, currency, language, paid, total } = doc;
  const t = i18n.getFixedT(language, 'paper');
  const price = (amount: number) => formatPrice(amount, currency, language);
  const day = (on: string) => formatDay(on, language);
  const taxes = taxesOf(items, doc.discount).filter(({ rate }) => rate > 0);
  const hasSums = doc.off > 0 || taxes.length > 0 || paid > 0;
  const left = Math.round((total - paid) * 100) / 100;
  const isBand = look.paper === 'band';
  const isLedger = look.paper === 'ledger';
  const isQuote = kind === 'quote';

  return (
    <article
      lang={language}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      style={{ '--mine': look.color } as CSSProperties}
      className={cn(
        'bg-surface shadow-panel rounded-panel tablet:p-8 desktop:p-12 overflow-hidden p-6 print:p-0 print:shadow-none',
        isBand && 'pt-0! print:pt-0!',
      )}
    >
      <Conditional.If condition={isBand}>
        <div className="paper-band tablet:-mx-8 desktop:-mx-12 tablet:px-8 desktop:px-12 -mx-6 mb-8 flex items-center justify-between gap-4 px-6 py-6 print:mx-0">
          <Letterhead name={sender.name} logo={look.logo} />
          <span className="type-heading">{t(`kind.${kind}`)}</span>
        </div>
      </Conditional.If>
      <Conditional.If condition={!isBand && (!!look.logo || !!sender.name)}>
        <div className={cn('text-fg mb-8 flex items-center justify-between gap-4', isLedger && 'paper-rule border-b-2 pb-5')}>
          <Letterhead name={sender.name} logo={look.logo} />
          <span className={cn(isLedger ? 'type-title' : 'type-strong text-label')}>{t(`kind.${kind}`)}</span>
        </div>
      </Conditional.If>

      <div className="tablet:flex-row tablet:justify-between tablet:gap-8 flex flex-col gap-7.5">
        <div className="tablet:pt-1.5 pt-px">
          <h1 className="flex">
            <InvoiceCode code={code} />
          </h1>
          <p className="type-line text-label tablet:mt-3 mt-1 wrap-anywhere">
            <bdi>{description}</bdi>
          </p>
        </div>
        <PartyLines party={sender} taxLabel={t('taxId')} className="tablet:text-end tablet:pt-px" />
      </div>

      <dl className="grid-cols-parties tablet:grid-cols-parties-wide tablet:mt-6 mt-8.5 grid">
        <div>
          <dt className={LABEL}>{t(isQuote ? 'quoteDate' : 'date')}</dt>
          <dd className={VALUE}>{day(createdOn)}</dd>
          <Conditional.If condition={kind !== 'credit'}>
            <dt className={cn(LABEL, 'mt-7.75')}>{t(isQuote ? 'validUntil' : 'due')}</dt>
            <dd className={VALUE}>{day(dueOn)}</dd>
          </Conditional.If>
        </div>
        <div className="min-w-0 pe-2">
          <dt className={LABEL}>{t(isQuote ? 'quoteFor' : 'billTo')}</dt>
          <dd className={cn(VALUE, 'wrap-anywhere')}>
            <bdi>{client.name}</bdi>
          </dd>
          <dd className="mt-1.75">
            <PartyLines party={client} taxLabel={t('taxId')} />
          </dd>
        </div>
        <Conditional.If condition={!!client.email}>
          <div className="tablet:col-auto tablet:mt-0 col-span-2 mt-8.75 min-w-0">
            <dt className={LABEL}>{t('sentTo')}</dt>
            <dd className={cn(VALUE, 'wrap-anywhere')}>
              <bdi>{client.email}</bdi>
            </dd>
          </div>
        </Conditional.If>
      </dl>

      <div
        className={cn(
          'tablet:mt-12.5 desktop:mt-11.75 tablet:pt-8.25 tablet:pb-9.75 mt-9.5 p-6 pb-5.75',
          isLedger ? 'paper-rule border-t px-0!' : 'bg-surface-sunken rounded-t-panel tablet:px-8',
        )}
      >
        <table className="block w-full">
          <thead className="tablet:block hidden">
            <tr className="type-body text-label grid-cols-lines grid">
              <th className="text-start font-medium">{t('item')}</th>
              <th className="text-center font-medium">{t('quantity')}</th>
              <th className="text-end font-medium">{t('price')}</th>
              <th className="text-end font-medium">{t('total')}</th>
            </tr>
          </thead>
          <tbody className="tablet:mt-8 tablet:gap-8 flex flex-col gap-6">
            {items.map((item, index) => (
              <tr
                key={`${index}-${item.name}`}
                className="tablet:grid-cols-lines type-strong text-fg grid break-inside-avoid grid-cols-2 items-center"
              >
                <td className="tablet:leading-5 min-w-0 pe-2 wrap-anywhere">
                  <bdi>{item.name}</bdi>
                  <span className="text-label tablet:hidden mt-2 block">
                    <bdi>
                      {item.quantity} x {price(item.price)}
                    </bdi>
                  </span>
                </td>
                <td className="text-label tablet:block hidden text-center">{item.quantity}</td>
                <td className="text-label tablet:block hidden text-end">{price(item.price)}</td>
                <td className="text-end">{price(lineAmount(item))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Conditional.If condition={!items.length}>
          <p className="type-line text-label">{t('noItems')}</p>
        </Conditional.If>
        <Conditional.If condition={hasSums}>
          <dl className="border-border type-body text-label ms-auto mt-8 flex max-w-80 flex-col gap-3 border-t pt-6">
            <Row label={t('sub')} value={price(doc.sub)} />
            <Conditional.If condition={doc.off > 0}>
              <Row
                label={doc.discount?.kind === 'percent' ? t('discountOf', { percent: doc.discount.value }) : t('discount')}
                value={`\u2212${price(doc.off)}`}
              />
            </Conditional.If>
            {taxes.map(({ rate, on, tax }) => (
              <Row key={rate} label={t('taxOf', { rate, on: price(on) })} value={price(tax)} />
            ))}
            <Conditional.If condition={paid > 0}>
              <>
                <Row label={t('total')} value={price(total)} />
                {payments.map((payment, index) => (
                  <Row
                    key={index}
                    label={t(payment.method === 'credit' ? 'credited' : 'paidOn', { day: day(payment.paidOn) })}
                    value={`\u2212${price(payment.amount)}`}
                  />
                ))}
              </>
            </Conditional.If>
          </dl>
        </Conditional.If>
      </div>
      <div
        className={cn(
          'tablet:px-8 flex min-h-20 break-inside-avoid items-center justify-between gap-4 px-6',
          isLedger ? 'paper-rule text-fg border-y-2 px-0!' : isBand ? 'paper-band rounded-b-panel' : 'bg-sum rounded-b-panel text-white',
        )}
      >
        <span className="type-body">{t(kind === 'invoice' ? (left <= 0 && paid > 0 ? 'amountPaid' : 'amountDue') : `amount.${kind}`)}</span>
        <span className="type-panel-title">{price(left <= 0 && paid > 0 ? total : left)}</span>
      </div>
      <p className="type-body text-label mt-4">
        <Words amount={left <= 0 ? total : left} currency={currency} language={language} />
      </p>

      <Conditional.If condition={!!doc.instalments}>
        <section className="mt-8 break-inside-avoid">
          <h2 className="type-strong text-fg">{t('parts')}</h2>
          <ol className="type-body text-label mt-4 flex max-w-100 flex-col gap-2.5">
            {duesOf(doc).map((due) => (
              <li key={due.on} className="flex justify-between gap-4">
                <span>{day(due.on)}</span>
                <span className="text-fg font-bold">{due.left ? price(due.amount) : t('partPaid', { amount: price(due.amount) })}</span>
              </li>
            ))}
          </ol>
        </section>
      </Conditional.If>

      <Conditional.If condition={!!doc.notes || !!sender.bank || !!url || !!doc.answer?.isYes}>
        <footer className="border-border type-body text-label tablet:grid-cols-[1fr_1fr_auto] mt-8 grid break-inside-avoid gap-8 border-t pt-6">
          <Conditional.If condition={!!doc.notes}>
            <div>
              <h2 className="type-strong text-fg mb-2.5">{t('notes')}</h2>
              <p dir="auto" className="whitespace-pre-line">
                {doc.notes}
              </p>
            </div>
          </Conditional.If>
          <Conditional.If condition={!!sender.bank && kind === 'invoice' && left > 0}>
            <div>
              <h2 className="type-strong text-fg mb-2.5">{t('howToPay')}</h2>
              <p dir="auto" className="whitespace-pre-line">
                {sender.bank}
              </p>
            </div>
          </Conditional.If>
          <Conditional.If condition={!!doc.answer?.isYes}>
            <div>
              <h2 className="type-strong text-fg mb-2.5">{t('acceptedBy')}</h2>
              <Signature path={doc.answer?.signature ?? ''} label={t('signature')} className="text-fg h-16 w-40" />
              <p>
                <bdi>{doc.answer?.name}</bdi>, {day((doc.answer?.at ?? createdOn).slice(0, 10))}
              </p>
            </div>
          </Conditional.If>
          <Conditional.If condition={!!url}>
            <div className="ms-auto hidden w-24 flex-col gap-2 text-center print:flex">
              <QrCode value={url ?? ''} label={t('scan')} className="text-fg w-full" />
              <span>{t('scan')}</span>
            </div>
          </Conditional.If>
        </footer>
      </Conditional.If>
    </article>
  );
};

const Letterhead: FC<{ name?: string; logo: string }> = ({ name, logo }) => (
  <span className="flex min-w-0 items-center gap-3">
    <Conditional.If condition={!!logo}>
      <img src={logo} alt="" className="h-10 max-w-40 object-contain" />
    </Conditional.If>
    <bdi className="type-section truncate">{name}</bdi>
  </span>
);

const Row: FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between gap-4">
    <dt>{label}</dt>
    <dd className="text-fg font-bold whitespace-nowrap">{value}</dd>
  </div>
);

const Words: FC<{ amount: number; currency: Currency; language: 'en' | 'ar' }> = ({ amount, currency, language }) => (
  <>{inWords(amount, currency, language)}</>
);
