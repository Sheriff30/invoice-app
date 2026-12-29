import { type FC, lazy, Suspense, useEffect, useState } from 'react';

import { DropdownMenu } from '@components/ui';
import { Conditional } from '@components/utils';

import type { Doc } from '@app-types';
import { expectedOn, habitsOf, isOpen, nextDue, shownStatus } from '@books';

import { KitLink, useBook, useKitNavigate } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { ArrowBackIcon } from '@assets/icons';
import { cn, formatDay } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import {
  Ban,
  BellRing,
  CopyPlus,
  FileMinus2,
  HandCoins,
  MoreHorizontal,
  Percent,
  Printer,
  ReceiptText,
  Repeat2,
  Send,
  Trash2,
} from 'lucide-react';

import { Confirm, ICON_BUTTON, Nothing, Panel, TEXT_BUTTON, useMoney } from '../parts';
import { CreditForm } from './CreditForm';
import { sharedUrl } from './docDefaults';
import { DocPaper } from './DocPaper';
import { InvoiceCode } from './InvoiceCode';
import { PaymentForm } from './PaymentForm';
import { PillButton } from './PillButton';
import { ShareForm } from './ShareForm';
import { StatusBadge } from './StatusBadge';
import { Timeline } from './Timeline';
import { useDocActions } from './useDocActions';

const DocDrawer = lazy(() => import('./form/DocDrawer'));

type Window_ = 'edit' | 'delete' | 'void' | 'pay' | 'share' | 'remind' | 'credit' | null;
const ITEM = 'h-10 gap-3 px-3 font-medium';

export const DocView: FC<{ doc: Doc }> = ({ doc }) => {
  const { t, currentLanguage } = useAppTranslation('invoices');
  const { t: tBooks } = useAppTranslation('books');
  const { book, today } = useBook();
  const { money } = useMoney();
  const navigate = useKitNavigate();
  const actions = useDocActions(doc);
  const [open, setOpen] = useState<Window_>(null);
  const [hasOpenedForm, setHasOpenedForm] = useState(false);
  const { id, code, kind, paid, total } = doc;

  const status = shownStatus(doc, today);
  const isOwed = isOpen(doc);
  const payments = book.payments.filter((payment) => payment.documentId === id);
  const events = book.events.filter((event) => event.documentId === id);
  const source = book.documents.find((one) => one.id === doc.sourceId);
  const made = book.documents.filter((one) => one.sourceId === id);
  const toList = kind === 'quote' ? FULL_ROUTES_PATH.BOOKS.QUOTES : FULL_ROUTES_PATH.HOME.INDEX;
  const canEdit =
    kind !== 'credit' &&
    ((kind === 'invoice' && status !== 'paid' && status !== 'void') || status === 'draft' || (kind === 'quote' && status === 'pending'));

  const habits = habitsOf(book);
  const habit = habits.get(doc.clientId ?? '') ?? null;
  const due = nextDue(doc);

  // The browser names a saved PDF after the page.
  useEffect(() => {
    const before = document.title;
    document.title = code;
    return () => {
      document.title = before;
    };
  }, [code]);

  const handleClose = () => setOpen(null);
  const handleEdit = () => {
    setHasOpenedForm(true);
    setOpen('edit');
  };
  const handleSend = async () => {
    if (await actions.markSent()) setOpen('share');
  };
  const handleDelete = async () => {
    const gone = await actions.remove('documents', id, t('toast.deleted', { code }));
    setOpen(null);
    if (gone) navigate(toList);
  };
  const handleVoid = async () => {
    await actions.void();
    setOpen(null);
  };

  return (
    <div className="invoice-column invoice-column-view tablet:pt-12.25 tablet:pb-14 desktop:pt-16.25 pt-8.25 pb-36.75 print:w-full print:p-0">
      <div className="type-strong text-fg flex h-3.75 items-center justify-between print:hidden">
        <KitLink href={toList} className="hover:text-nav-icon focus-ring flex items-center gap-5.25 rounded-sm transition-colors">
          <ArrowBackIcon className="text-brand-light rtl:-scale-x-100" />
          {t('view.back')}
        </KitLink>
        <button
          type="button"
          onClick={() => window.print()}
          className="text-label hover:text-brand focus-ring flex cursor-pointer items-center gap-2 rounded-sm transition-colors"
        >
          <Printer aria-hidden className="size-4" />
          {t('view.print')}
        </button>
      </div>

      <div className="bg-surface shadow-panel rounded-panel tablet:mt-7.75 tablet:h-22 tablet:px-8 mt-7.75 flex h-22.75 items-center px-6 print:hidden">
        <div className="tablet:justify-start tablet:gap-5 flex grow items-center justify-between">
          <span className="type-line text-client">{t('status.label')}</span>
          <StatusBadge status={status} />
        </div>
        <div className="bg-surface shadow-popup tablet:static tablet:h-auto tablet:p-0 tablet:shadow-none max-tablet:*:px-5 fixed inset-x-0 bottom-0 z-20 flex h-22.75 items-center justify-end gap-2 px-6">
          <DropdownMenu modal={false}>
            <DropdownMenu.Trigger aria-label={tBooks('actions.more')} className={cn(ICON_BUTTON, 'me-auto size-11 px-0! tablet:me-0')}>
              <MoreHorizontal aria-hidden className="size-5" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={16} className="shadow-popup rounded-panel w-64 p-2">
              <Conditional.If condition={status !== 'draft' && status !== 'void'}>
                <DropdownMenu.Item className={ITEM} onSelect={() => setOpen('share')}>
                  <Send aria-hidden className="rtl:-scale-x-100" />
                  {tBooks('actions.share')}
                </DropdownMenu.Item>
              </Conditional.If>
              <Conditional.If condition={isOwed}>
                <>
                  <DropdownMenu.Item className={ITEM} onSelect={() => setOpen('remind')}>
                    <BellRing aria-hidden />
                    {tBooks('actions.remind')}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item className={ITEM} onSelect={() => setOpen('pay')}>
                    <HandCoins aria-hidden />
                    {tBooks('actions.pay')}
                  </DropdownMenu.Item>
                </>
              </Conditional.If>
              <Conditional.If condition={actions.lateFee > 0 && !doc.instalments}>
                <DropdownMenu.Item className={ITEM} onSelect={() => void actions.addLateFee()}>
                  <Percent aria-hidden />
                  {tBooks('actions.lateFee', { amount: money(actions.lateFee, doc.currency) })}
                </DropdownMenu.Item>
              </Conditional.If>
              <Conditional.If condition={kind !== 'credit'}>
                <DropdownMenu.Item className={ITEM} onSelect={() => void actions.duplicate()}>
                  <CopyPlus aria-hidden />
                  {tBooks('actions.duplicate')}
                </DropdownMenu.Item>
              </Conditional.If>
              <Conditional.If condition={kind === 'invoice'}>
                <DropdownMenu.Item className={ITEM} onSelect={() => void actions.repeat()}>
                  <Repeat2 aria-hidden />
                  {tBooks('actions.repeat')}
                </DropdownMenu.Item>
              </Conditional.If>
              <Conditional.If
                condition={kind === 'invoice' && status !== 'draft' && status !== 'void' && !made.some((one) => one.kind === 'credit')}
              >
                <DropdownMenu.Item className={ITEM} onSelect={() => setOpen('credit')}>
                  <FileMinus2 aria-hidden />
                  {tBooks('actions.credit')}
                </DropdownMenu.Item>
              </Conditional.If>
              <Conditional.If condition={status !== 'draft' && status !== 'void' && !paid}>
                <DropdownMenu.Item className={ITEM} onSelect={() => setOpen('void')}>
                  <Ban aria-hidden />
                  {tBooks('actions.void')}
                </DropdownMenu.Item>
              </Conditional.If>
            </DropdownMenu.Content>
          </DropdownMenu>
          <Conditional.If condition={canEdit}>
            <PillButton look="quiet" onClick={handleEdit}>
              {t('view.edit')}
            </PillButton>
          </Conditional.If>
          <PillButton look="danger" onClick={() => setOpen('delete')}>
            {t('view.delete')}
          </PillButton>
          <Conditional.If condition={status === 'draft'}>
            <PillButton disabled={actions.isBusy || !doc.items.length || !doc.client.name} onClick={() => void handleSend()}>
              {t('view.send')}
            </PillButton>
          </Conditional.If>
          <Conditional.If condition={isOwed}>
            <PillButton disabled={actions.isBusy} onClick={() => void actions.markPaid()} className="tablet:grow-0 tablet:px-6 grow px-0">
              {t('view.markPaid')}
            </PillButton>
          </Conditional.If>
          <Conditional.If condition={kind === 'quote' && (status === 'accepted' || status === 'pending') && !made.length}>
            <PillButton look={status === 'accepted' ? 'brand' : 'quiet'} disabled={actions.isBusy} onClick={() => void actions.toInvoice()}>
              {t('view.toInvoice')}
            </PillButton>
          </Conditional.If>
        </div>
      </div>

      <Conditional.If condition={!!source || made.length > 0}>
        <ul className="type-body text-fg-muted mt-4 flex flex-wrap gap-x-6 gap-y-2 px-2 print:hidden">
          {[...(source ? [source] : []), ...made].map((one) => (
            <li key={one.id} className="flex items-center gap-2">
              <ReceiptText aria-hidden className="text-nav-icon size-4" strokeWidth={1.75} />
              {tBooks(one === source ? `from.${one.kind}` : `made.${one.kind}`)}
              <KitLink href={`${FULL_ROUTES_PATH.INVOICES.VIEW}/${one.code}`} className="focus-ring rounded-sm hover:underline">
                <InvoiceCode code={one.code} />
              </KitLink>
            </li>
          ))}
        </ul>
      </Conditional.If>

      <div className="tablet:mt-6 mt-4 print:mt-0">
        <DocPaper doc={doc} look={book.settings} payments={payments} url={status === 'draft' ? undefined : sharedUrl(doc.token)} />
      </div>

      <div className="tablet:grid-cols-2 mt-6 grid items-start gap-6 print:hidden">
        <Conditional.If condition={kind === 'invoice' && status !== 'draft'}>
          <Panel
            title={tBooks('pay.payments')}
            hint={
              isOwed && habit && due
                ? tBooks('pay.expect', {
                    day: formatDay(expectedOn(due.on, habit, today), currentLanguage),
                    habit: tBooks(habit.delay > 0 ? 'pay.usuallyLate' : habit.delay < 0 ? 'pay.usuallyEarly' : 'pay.usuallyOnTime', {
                      count: Math.abs(habit.delay),
                    }),
                  })
                : undefined
            }
            action={
              <Conditional.If condition={isOwed}>
                <button type="button" onClick={() => setOpen('pay')} className={TEXT_BUTTON}>
                  {tBooks('actions.pay')}
                </button>
              </Conditional.If>
            }
          >
            <Meter paid={paid} total={total} />
            <ul className="flex flex-col gap-3">
              {payments.map((payment) => (
                <li key={payment.id} className="flex items-center gap-3">
                  <div className="min-w-0 grow">
                    <p className="type-strong-tall text-fg">{money(payment.amount, doc.currency)}</p>
                    <p className="type-body text-fg-muted">
                      {formatDay(payment.paidOn, currentLanguage)}, {tBooks(`methods.${payment.method}`)} <bdi>{payment.reference}</bdi>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={actions.isBusy}
                    aria-label={tBooks('pay.remove', { amount: money(payment.amount, doc.currency) })}
                    onClick={() => void actions.remove('payments', payment.id, tBooks('pay.removed'))}
                    className={ICON_BUTTON}
                  >
                    <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
            <Conditional.If condition={!payments.length}>
              <Nothing>{tBooks('pay.none')}</Nothing>
            </Conditional.If>
          </Panel>
        </Conditional.If>
        <Panel title={tBooks('events.title')} className={cn((kind !== 'invoice' || status === 'draft') && 'col-span-full')}>
          <Timeline events={events} who={doc.client.name} />
        </Panel>
      </div>

      <Confirm
        open={open === 'delete'}
        onOpenChange={handleClose}
        title={t('delete.title')}
        text={t(`delete.text_${kind}`, { code })}
        action={t('delete.confirm')}
        isBusy={actions.isBusy}
        onConfirm={() => void handleDelete()}
      />
      <Confirm
        open={open === 'void'}
        onOpenChange={handleClose}
        title={tBooks('void.title', { code })}
        text={tBooks('void.text')}
        action={tBooks('void.action')}
        isBusy={actions.isBusy}
        onConfirm={() => void handleVoid()}
      />
      <Conditional.If condition={open === 'pay'}>
        <PaymentForm doc={doc} open onOpenChange={handleClose} />
      </Conditional.If>
      <Conditional.If condition={open === 'credit'}>
        <CreditForm doc={doc} open onOpenChange={handleClose} />
      </Conditional.If>
      <Conditional.If condition={open === 'share' || open === 'remind'}>
        <ShareForm key={open} doc={doc} isReminder={open === 'remind'} open onOpenChange={handleClose} />
      </Conditional.If>
      <Conditional.If condition={hasOpenedForm}>
        <Suspense>
          <DocDrawer open={open === 'edit'} onOpenChange={handleClose} kind={kind} doc={doc} />
        </Suspense>
      </Conditional.If>
    </div>
  );
};

const Meter: FC<{ paid: number; total: number }> = ({ paid, total }) => {
  const share = total ? Math.min(100, Math.round((paid / total) * 100)) : 100;
  const { t } = useAppTranslation('books');
  return (
    <div role="img" aria-label={t('pay.share', { percent: share })} className="bg-box h-2 overflow-hidden rounded-full">
      <div className="bg-paid h-full rounded-full" style={{ width: `${share}%` }} />
    </div>
  );
};
