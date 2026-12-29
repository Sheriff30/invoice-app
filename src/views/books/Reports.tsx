import { type FC, type ReactNode } from 'react';

import { parseAsStringLiteral, useQueryState } from 'nuqs';

import { Conditional } from '@components/utils';

import { byClient, profit, SPANS, spanOf, taxReturn, writeCsv } from '@books';

import { KitLink, useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { cn, formatDay } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Download, Printer } from 'lucide-react';

import { PillButton } from '../invoices/PillButton';
import { Figure, Nothing, Page, Panel, TEXT_BUTTON, useMoney } from '../parts';
import { download } from './download';

const MOST_CLIENTS = 8;

/** What the accountant asks for: profit, tax, and where the money comes from. */
export const Reports: FC = () => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book, today } = useBook();
  const { money, home } = useMoney();
  const [name, setName] = useQueryState('span', parseAsStringLiteral(SPANS).withDefault('year'));
  const span = spanOf(name, today);
  const sums = profit(book, span);
  const tax = taxReturn(book, span);
  const clients = byClient(book, span);
  const most = Math.max(1, ...clients.map(({ billed }) => billed));

  const handleExport = () => {
    const docs = new Map(book.documents.map((doc) => [doc.id, doc]));
    const rows = [
      ...book.documents
        .filter((doc) => doc.kind !== 'quote' && doc.status === 'sent' && doc.createdOn >= span.from && doc.createdOn <= span.to)
        .map((doc) => [
          doc.createdOn,
          doc.kind,
          doc.code,
          doc.client.name ?? '',
          doc.currency,
          doc.sub - doc.off,
          doc.tax,
          doc.kind === 'credit' ? -doc.total : doc.total,
          doc.rate,
        ]),
      ...book.payments
        .filter((payment) => payment.paidOn >= span.from && payment.paidOn <= span.to)
        .map((payment) => {
          const doc = docs.get(payment.documentId);
          return [
            payment.paidOn,
            'payment',
            doc?.code ?? '',
            doc?.client.name ?? '',
            doc?.currency ?? '',
            '',
            '',
            payment.amount,
            doc?.rate ?? 1,
          ];
        }),
      ...book.expenses
        .filter((expense) => expense.spentOn >= span.from && expense.spentOn <= span.to)
        .map((expense) => [
          expense.spentOn,
          'expense',
          '',
          expense.vendor,
          expense.currency,
          Number((expense.amount - expense.tax).toFixed(2)),
          expense.tax,
          -expense.amount,
          expense.rate,
        ]),
    ].toSorted((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
    download(
      `books-${span.from}-${span.to}.csv`,
      writeCsv([['date', 'type', 'number', 'name', 'currency', 'net', 'tax', 'total', `rate to ${home}`], ...rows]),
      'text/csv',
    );
  };

  return (
    <Page
      title={tNav('reports')}
      hint={t('reports.between', { from: formatDay(span.from, currentLanguage), to: formatDay(span.to, currentLanguage) })}
      actions={
        <>
          <button type="button" onClick={() => window.print()} className={cn(TEXT_BUTTON, 'text-label! px-2')}>
            <Printer aria-hidden className="size-4" />
            {t('statement.print')}
          </button>
          <PillButton look="quiet" onClick={handleExport} className="gap-2.5">
            <Download aria-hidden className="size-4" strokeWidth={2} />
            {t('reports.export')}
          </PillButton>
        </>
      }
    >
      <div role="radiogroup" aria-label={t('reports.span')} className="flex scrollbar-none gap-2 overflow-x-auto p-1 print:hidden">
        {SPANS.map((one) => (
          <button
            key={one}
            type="button"
            role="radio"
            aria-checked={name === one}
            onClick={() => void setName(one)}
            className={cn(
              'type-strong focus-ring h-10 shrink-0 cursor-pointer rounded-full px-5 pt-0.5 transition-colors',
              name === one ? 'bg-brand text-white' : 'bg-surface text-quiet-fg hover:text-brand',
            )}
          >
            {t(`reports.spans.${one}`)}
          </button>
        ))}
      </div>

      <dl className="tablet:grid-cols-3 grid gap-4">
        <Figure label={t('reports.income')} value={money(sums.income)} hint={t('reports.noTax')} />
        <Figure label={t('reports.costs')} value={money(sums.spent)} hint={t('reports.noTax')} />
        <Figure
          label={t('reports.profit')}
          value={money(sums.profit)}
          tone={sums.profit < 0 ? 'bad' : 'good'}
          hint={sums.income ? t('reports.margin', { percent: Math.round((sums.profit / sums.income) * 100) }) : undefined}
        />
      </dl>

      <div className="desktop:grid-cols-2 grid items-start gap-6">
        <Panel title={t('reports.profitTitle')}>
          <dl className="flex flex-col">
            <Total label={t('reports.income')} value={money(sums.income)} isStrong />
            {sums.costs.map(({ category, amount }) => (
              <Total key={category} label={t(`categories.${category}`)} value={`\u2212${money(amount)}`} />
            ))}
            <Total label={t('reports.profit')} value={sums.profit < 0 ? `\u2212${money(-sums.profit)}` : money(sums.profit)} isStrong />
          </dl>
        </Panel>
        <Panel title={t('reports.taxTitle')} hint={t('reports.taxHint')}>
          <dl className="flex flex-col">
            {tax.rates.map(({ rate, on, tax: charged }) => (
              <Total key={rate} label={t('reports.taxAt', { rate, amount: money(on) })} value={money(charged)} />
            ))}
            <Total label={t('reports.charged')} value={money(tax.charged)} isStrong />
            <Total label={t('reports.reclaimed')} value={`\u2212${money(tax.paid)}`} />
            <Total label={t(tax.due < 0 ? 'reports.taxBack' : 'reports.taxDue')} value={money(Math.abs(tax.due))} isStrong />
          </dl>
        </Panel>
      </div>

      <Panel title={t('reports.clients')}>
        <ul className="flex flex-col gap-4">
          {clients.slice(0, MOST_CLIENTS).map(({ client, name: who, billed, owed, count }) => (
            <li
              key={client?.id ?? who}
              className="tablet:grid-cols-[12rem_1fr_7.5rem] type-body text-fg-muted grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1.5"
            >
              <NameLink id={client?.id}>
                <span className="own-direction text-fg block truncate font-bold">{who}</span>
                <span>{t('clients.invoices', { count })}</span>
              </NameLink>
              <span aria-hidden className="tablet:block hidden h-3">
                <span className="bg-brand block h-full rounded-sm" style={{ width: `${(Math.max(0, billed) / most) * 100}%` }} />
              </span>
              <span className="text-end">
                <span className="text-fg block font-bold">{money(billed)}</span>
                <Conditional.If condition={owed > 0}>{t('reports.owes', { amount: money(owed) })}</Conditional.If>
              </span>
            </li>
          ))}
        </ul>
        <Conditional.If condition={!clients.length}>
          <Nothing>{t('reports.none')}</Nothing>
        </Conditional.If>
      </Panel>
    </Page>
  );
};

const Total: FC<{ label: string; value: string; isStrong?: boolean }> = ({ label, value, isStrong }) => (
  <div
    className={cn(
      'border-border-subtle flex justify-between gap-4 border-b py-3 last:border-0',
      isStrong ? 'type-strong-tall text-fg' : 'type-body text-fg-muted',
    )}
  >
    <dt>{label}</dt>
    <dd className="whitespace-nowrap">{value}</dd>
  </div>
);

const NameLink: FC<{ id?: string; children: ReactNode }> = ({ id, children }) => {
  if (!id) return <span className="min-w-0">{children}</span>;
  return (
    <KitLink href={`${FULL_ROUTES_PATH.BOOKS.CLIENTS}/${id}`} className="focus-ring min-w-0 rounded-sm hover:underline">
      {children}
    </KitLink>
  );
};
