import { type FC, useState } from 'react';
import { useParams } from 'react-router';

import { Conditional } from '@components/utils';

import type { Client as ClientRow } from '@app-types';
import { addUp, atHome, habitsOf, isOpen, leftOf } from '@books';

import { KitLink, useBook, useKitNavigate } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { ArrowBackIcon } from '@assets/icons';
import { formatDay, formatPrice } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Printer } from 'lucide-react';

import { DocRow } from '../invoices/DocRow';
import DocDrawer from '../invoices/form/DocDrawer';
import { InvoiceNotice } from '../invoices/InvoiceNotice';
import { PillButton } from '../invoices/PillButton';
import { Confirm, Figure, Nothing, Panel, TEXT_BUTTON, useMoney } from '../parts';
import { ClientForm } from './ClientForm';
import { Initial } from './Initial';
import { billThem, hoursOf, unbilledOf } from './unbilled';

export const Client: FC = () => {
  const { id } = useParams();
  const { t } = useAppTranslation('books');
  const { book } = useBook();
  const client = book.clients.find((one) => one.id === id);
  if (client) return <ClientView key={client.id} client={client} />;
  return (
    <div className="invoice-column py-32">
      <InvoiceNotice title={t('clients.missing')} hint={t('clients.missingHint')}>
        <KitLink href={FULL_ROUTES_PATH.BOOKS.CLIENTS} className={TEXT_BUTTON}>
          {t('clients.all')}
        </KitLink>
      </InvoiceNotice>
    </div>
  );
};

const ClientView: FC<{ client: ClientRow }> = ({ client }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { t: tInvoices } = useAppTranslation('invoices');
  const { t: tNav } = useAppTranslation('nav');
  const { book, today } = useBook();
  const { money } = useMoney();
  const navigate = useKitNavigate();
  const { isBusy, run, save, remove } = useBookActions();
  const [open, setOpen] = useState<'edit' | 'invoice' | 'quote' | 'delete' | null>(null);

  const docs = book.documents.filter((doc) => doc.clientId === client.id);
  const invoices = docs.filter((doc) => doc.kind === 'invoice' && doc.status === 'sent');
  const owed = invoices.filter(isOpen);
  const habit = habitsOf(book).get(client.id);
  const unbilled = unbilledOf(book, client.id);
  const hasUnbilled = unbilled.hours.length > 0 || unbilled.expenses.length > 0;

  const handleBill = async () => {
    const made = await run((store) => billThem(store, book, today, client, unbilled), t('unbilled.made'));
    if (made) navigate(`${FULL_ROUTES_PATH.INVOICES.VIEW}/${made.value.code}`);
  };
  const handleArchive = () =>
    void save('clients', { ...client, isArchived: !client.isArchived }, t(client.isArchived ? 'clients.restored' : 'clients.archived'));
  const handleDelete = async () => {
    const gone = await remove('clients', client.id, t('clients.deleted'));
    setOpen(null);
    if (gone) navigate(FULL_ROUTES_PATH.BOOKS.CLIENTS);
  };

  return (
    <div className="book-column tablet:pt-12.25 desktop:pt-16.25 pt-8.25 pb-16 print:w-full print:p-0">
      <KitLink
        href={FULL_ROUTES_PATH.BOOKS.CLIENTS}
        className="type-strong text-fg hover:text-nav-icon focus-ring flex w-fit items-center gap-5.25 rounded-sm transition-colors print:hidden"
      >
        <ArrowBackIcon className="text-brand-light rtl:-scale-x-100" />
        {tNav('clients')}
      </KitLink>

      <header className="mt-8 flex flex-wrap items-center gap-5 print:hidden">
        <Initial name={client.name} className="size-14 text-xl" />
        <div className="min-w-0 grow">
          <h1 className="type-heading text-fg leading-8">
            <bdi>{client.name}</bdi>
          </h1>
          <p className="type-body text-fg-muted flex flex-wrap gap-x-4">
            <a href={`mailto:${client.email}`} className="hover:text-brand focus-ring rounded-sm">
              <bdi>{client.email}</bdi>
            </a>
            <a href={`tel:${client.phone}`} className="hover:text-brand focus-ring rounded-sm">
              <bdi dir="ltr">{client.phone}</bdi>
            </a>
            <bdi>{[client.city, client.country].filter(Boolean).join(', ')}</bdi>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PillButton look="quiet" onClick={() => setOpen('edit')}>
            {tInvoices('view.edit')}
          </PillButton>
          <PillButton look="quiet" onClick={() => setOpen('quote')}>
            {tInvoices('list.newQuote')}
          </PillButton>
          <PillButton onClick={() => setOpen('invoice')}>{tInvoices('list.new')}</PillButton>
        </div>
      </header>

      <dl className="tablet:grid-cols-3 mt-8 grid gap-4 print:hidden">
        <Figure
          label={t('clients.owes')}
          value={money(addUp(owed.map((doc) => atHome(leftOf(doc), doc))))}
          hint={t('overview.openCount', { count: owed.length })}
        />
        <Figure
          label={t('clients.billedAll')}
          value={money(addUp(invoices.map((doc) => atHome(doc.total, doc))))}
          hint={t('clients.invoices', { count: invoices.length })}
        />
        <Figure
          label={t('clients.pays')}
          value={
            habit
              ? t(habit.delay > 0 ? 'clients.late' : habit.delay < 0 ? 'clients.early' : 'clients.onTime', { count: Math.abs(habit.delay) })
              : '\u2013'
          }
          hint={habit ? t('clients.habitHint', { percent: Math.round(habit.onTime * 100), count: habit.from }) : t('clients.noHabit')}
        />
      </dl>

      <div className="mt-6 flex flex-col gap-6">
        <Conditional.If condition={hasUnbilled}>
          <Panel
            title={t('unbilled.title', {
              amount: formatPrice(unbilled.amount, unbilled.hours[0]?.project.currency ?? client.currency, currentLanguage),
            })}
            className="print:hidden"
            action={
              <PillButton disabled={isBusy} onClick={() => void handleBill()}>
                {t('unbilled.bill')}
              </PillButton>
            }
          >
            <ul className="type-body text-fg-muted flex flex-col gap-2.5">
              {unbilled.hours.map(({ project, entries }) => (
                <li key={project.id} className="flex justify-between gap-4">
                  <span>
                    <bdi className="text-fg font-bold">{project.name}</bdi>, {t('hours', { count: hoursOf(entries) })}
                  </span>
                  <span className="text-fg font-bold">
                    {formatPrice(hoursOf(entries) * project.rate, project.currency, currentLanguage)}
                  </span>
                </li>
              ))}
              {unbilled.expenses.map((expense) => (
                <li key={expense.id} className="flex justify-between gap-4">
                  <bdi className="text-fg font-bold">{expense.vendor}</bdi>
                  <span className="text-fg font-bold">{formatPrice(expense.amount, expense.currency, currentLanguage)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </Conditional.If>

        <Statement client={client} />

        <section aria-labelledby="client-docs" className="flex flex-col gap-4 print:hidden">
          <h2 id="client-docs" className="type-section text-fg">
            {t('clients.papers')}
          </h2>
          <ul className="flex flex-col gap-4">
            {docs.map((doc) => (
              <DocRow key={doc.id} doc={doc} />
            ))}
          </ul>
          <Conditional.If condition={!docs.length}>
            <Nothing>{t('clients.noPapers')}</Nothing>
          </Conditional.If>
        </section>

        <Conditional.If condition={!!client.note}>
          <Panel title={t('clients.note')} className="print:hidden">
            <p dir="auto" className="type-prose text-fg whitespace-pre-line">
              {client.note}
            </p>
          </Panel>
        </Conditional.If>
        <div className="flex gap-6 print:hidden">
          <button type="button" disabled={isBusy} onClick={handleArchive} className={TEXT_BUTTON}>
            {t(client.isArchived ? 'clients.restore' : 'clients.archive')}
          </button>
          <Conditional.If condition={!docs.length}>
            <button type="button" onClick={() => setOpen('delete')} className={`${TEXT_BUTTON} text-danger!`}>
              {t('clients.delete')}
            </button>
          </Conditional.If>
        </div>
      </div>

      <Conditional.If condition={open === 'edit'}>
        <ClientForm client={client} open onOpenChange={() => setOpen(null)} />
      </Conditional.If>
      <Conditional.If condition={open === 'invoice' || open === 'quote'}>
        <DocDrawer kind={open === 'quote' ? 'quote' : 'invoice'} client={client} open onOpenChange={() => setOpen(null)} />
      </Conditional.If>
      <Confirm
        open={open === 'delete'}
        onOpenChange={() => setOpen(null)}
        title={t('clients.deleteTitle', { name: client.name })}
        text={t('clients.deleteText')}
        action={t('clients.delete')}
        isBusy={isBusy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};

type Move = { key: string; on: string; what: string; code: string; amount: number };
const MOST_MOVES = 12;

/** Everything between the two of us in order, with what was owed after each: a statement of account, ready to print. */
const Statement: FC<{ client: ClientRow }> = ({ client }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { book, today } = useBook();
  const docs = book.documents.filter(
    (doc) => doc.clientId === client.id && doc.kind === 'invoice' && doc.status === 'sent' && doc.currency === client.currency,
  );
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const moves: Move[] = [
    ...docs.map((doc) => ({ key: doc.id, on: doc.createdOn, what: t('statement.invoice'), code: doc.code, amount: doc.total })),
    ...book.payments.flatMap((payment) => {
      const doc = byId.get(payment.documentId);
      return doc
        ? [
            {
              key: payment.id,
              on: payment.paidOn,
              what: t(payment.method === 'credit' ? 'statement.credit' : 'statement.payment'),
              code: doc.code,
              amount: -payment.amount,
            },
          ]
        : [];
    }),
  ].toSorted((a, b) => (a.on === b.on ? b.amount - a.amount : a.on < b.on ? -1 : 1));
  const rows = moves.map((move, index) => ({ ...move, after: addUp(moves.slice(0, index + 1).map(({ amount }) => amount)) }));
  const [isWhole, setIsWhole] = useState(false);
  const shown = isWhole ? rows : rows.slice(-MOST_MOVES);
  const write = (amount: number) => formatPrice(amount, client.currency, currentLanguage);
  if (!rows.length) return null;

  return (
    <Panel
      title={t('statement.title')}
      hint={t('statement.hint', { name: client.name, day: formatDay(today, currentLanguage) })}
      className="print:p-0 print:shadow-none"
      action={
        <button type="button" onClick={() => window.print()} className={`${TEXT_BUTTON} print:hidden`}>
          <Printer aria-hidden className="size-4" />
          {t('statement.print')}
        </button>
      }
    >
      <div tabIndex={0} role="region" aria-label={t('statement.title')} className="focus-ring relative overflow-x-auto rounded-sm">
        <table className="type-body w-full min-w-120">
          <thead>
            <tr className="text-label border-border border-b">
              <th className="py-3 text-start font-medium">{t('statement.day')}</th>
              <th className="py-3 text-start font-medium">{t('statement.what')}</th>
              <th className="py-3 text-end font-medium">{t('statement.amount')}</th>
              <th className="py-3 text-end font-medium">{t('statement.balance')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.key} className="border-border-subtle text-fg border-b">
                <td className="py-3 whitespace-nowrap">{formatDay(row.on, currentLanguage)}</td>
                <td className="py-3">
                  {row.what} <bdi dir="ltr">#{row.code}</bdi>
                </td>
                <td className="py-3 text-end whitespace-nowrap">{row.amount < 0 ? `\u2212${write(-row.amount)}` : write(row.amount)}</td>
                <td className="py-3 text-end font-bold whitespace-nowrap">{write(row.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Conditional.If condition={rows.length > shown.length}>
        <button type="button" onClick={() => setIsWhole(true)} className={`${TEXT_BUTTON} self-start print:hidden`}>
          {t('statement.whole', { count: rows.length })}
        </button>
      </Conditional.If>
    </Panel>
  );
};
