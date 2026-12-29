import { type FC, type FormEvent, useState } from 'react';
import { useParams } from 'react-router';

import { useQueryClient } from '@tanstack/react-query';

import { Skeleton } from '@components/ui';
import { Conditional } from '@components/utils';

import { Toaster } from '@components/shared';

import type { SharedDoc } from '@app-types';
import { leftOf, nextDue, shownStatus } from '@books';

import { portalFor, useSharedDocQuery } from '@hooks/queries';
import { refusalOf } from '@hooks/mutations';
import { useAppTranslation, useNow, useToast } from '@hooks/shared';

import { cn, formatDay, formatPrice, toDay } from '@utils';

import { Printer } from 'lucide-react';

import { DocPaper } from '../invoices/DocPaper';
import { InvoiceNotice } from '../invoices/InvoiceNotice';
import { PillButton } from '../invoices/PillButton';
import { BOX } from '../parts/Fields';
import { SignaturePad } from './SignaturePad';

/** A document at its own address, as its client opens it. In the client's language, with no account and no app around it. */
export const SharedDocView: FC = () => {
  const { token = '' } = useParams();
  const { i18n } = useAppTranslation('paper');
  const { data: shared, isPending, isError, refetch } = useSharedDocQuery(token);
  const language = shared?.document.language ?? (i18n.language === 'ar' ? 'ar' : 'en');
  const t = i18n.getFixedT(language, 'paper');

  return (
    <div lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} className="bg-canvas min-h-dvh">
      <Toaster />
      <main className="invoice-column tablet:py-14 py-8 print:w-full print:p-0">
        <Conditional>
          <Conditional.If condition={!!shared}>
            <SharedPaper key={token} token={token} shared={shared as SharedDoc} />
          </Conditional.If>
          <Conditional.If condition={isPending}>
            <Skeleton className="rounded-panel h-157.75" />
          </Conditional.If>
          <Conditional.Else>
            <div className="py-20">
              <InvoiceNotice title={t(isError ? 'page.failed' : 'page.missing')} hint={t(isError ? 'page.failedHint' : 'page.missingHint')}>
                <Conditional.If condition={isError}>
                  <PillButton look="quiet" onClick={() => void refetch()}>
                    {t('page.retry')}
                  </PillButton>
                </Conditional.If>
              </InvoiceNotice>
            </div>
          </Conditional.Else>
        </Conditional>
        <p lang="en" dir="ltr" className="text-fg-muted mt-10 text-center text-sm print:hidden">
          Made with love by Sherif Fouad
        </p>
      </main>
    </div>
  );
};

type SharedPaperProps = { token: string; shared: SharedDoc };

const SharedPaper: FC<SharedPaperProps> = ({ token, shared }) => {
  const { document: doc, payments, look, said } = shared;
  const { i18n } = useAppTranslation('paper');
  const t = i18n.getFixedT(doc.language, 'paper');
  const today = toDay(useNow());
  // The parts only the owner sees make no difference to these.
  const whole = { ...doc, clientId: null, scheduleId: null, scheduleOn: null, sourceId: null, rate: 1 };
  const status = shownStatus(whole, today);
  const due = nextDue(whole);
  const price = (amount: number) => formatPrice(amount, doc.currency, doc.language);
  const isOwed = doc.kind === 'invoice' && doc.status === 'sent' && leftOf(doc) > 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <p className="type-heading text-fg leading-8">
            <Conditional>
              <Conditional.If condition={isOwed}>
                {t('page.toPay', { amount: price(due?.left ?? leftOf(doc)), day: formatDay(due?.on ?? doc.dueOn, doc.language) })}
              </Conditional.If>
              <Conditional.Else>{t(`page.status.${status}`, { name: doc.sender.name })}</Conditional.Else>
            </Conditional>
          </p>
          <Conditional.If condition={status === 'overdue'}>
            <p className="type-body text-danger mt-1">{t('page.late')}</p>
          </Conditional.If>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="type-strong text-label hover:text-brand focus-ring flex cursor-pointer items-center gap-2 rounded-sm transition-colors"
        >
          <Printer aria-hidden className="size-4" />
          {t('page.print')}
        </button>
      </header>

      <DocPaper doc={doc} look={look} payments={payments} url={window.location.href} />

      <Conditional.If condition={doc.kind === 'quote' && status === 'pending'}>
        <AnswerForm token={token} doc={doc} />
      </Conditional.If>
      <TellForm token={token} doc={doc} isOwed={isOwed} said={said} />
    </div>
  );
};

const PANEL = 'bg-surface shadow-panel rounded-panel flex flex-col gap-5 p-6 tablet:p-8 print:hidden';

/** Says something to the document's owner, then reads it again. */
const useTelling = (token: string, language: 'en' | 'ar') => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { i18n } = useAppTranslation('paper');
  const t = i18n.getFixedT(language, 'paper');
  const [isBusy, setIsBusy] = useState(false);
  const tell = async (action: () => Promise<void>, done: string) => {
    setIsBusy(true);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['shared', token] });
      // In the demo, the books are in this browser too.
      void queryClient.invalidateQueries({ queryKey: ['book'] });
      toast({ title: done, tone: 'success' });
      return true;
    } catch (error) {
      toast({ title: t(refusalOf(error) === 'too_many' ? 'page.tooMany' : 'page.notSent'), tone: 'danger' });
      return false;
    } finally {
      setIsBusy(false);
    }
  };
  return { t, isBusy, tell };
};

const AnswerForm: FC<{ token: string; doc: SharedDoc['document'] }> = ({ token, doc }) => {
  const { t, isBusy, tell } = useTelling(token, doc.language);
  const [name, setName] = useState('');
  const [signature, setSignature] = useState('');
  const [isNo, setIsNo] = useState(false);
  const [reason, setReason] = useState('');
  const isReady = name.trim().length > 0 && (isNo || signature.length >= 10);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isReady)
      void tell(
        () => portalFor(token).answer(token, { isYes: !isNo, name: name.trim(), signature, reason: reason.trim() }),
        t(isNo ? 'answer.saidNo' : 'answer.saidYes'),
      );
  };

  return (
    <form onSubmit={handleSubmit} className={PANEL}>
      <div>
        <h2 className="type-section text-fg leading-6">{t(isNo ? 'answer.noTitle' : 'answer.title')}</h2>
        <p className="type-prose text-label mt-1">{t(isNo ? 'answer.noHint' : 'answer.hint', { name: doc.sender.name })}</p>
      </div>
      <label className="type-line text-label flex flex-col gap-2.5">
        {t('answer.name')}
        <input
          value={name}
          maxLength={120}
          autoComplete="name"
          dir="auto"
          onChange={(event) => setName(event.target.value)}
          className={BOX}
        />
      </label>
      <Conditional>
        <Conditional.If condition={isNo}>
          <label className="type-line text-label flex flex-col gap-2.5">
            {t('answer.reason')}
            <textarea
              value={reason}
              rows={3}
              maxLength={500}
              dir="auto"
              onChange={(event) => setReason(event.target.value)}
              className={cn(BOX, 'h-auto py-3 leading-5')}
            />
          </label>
        </Conditional.If>
        <Conditional.Else>
          <div className="flex max-w-120 flex-col gap-2.5">
            <span className="type-line text-label flex justify-between">
              {t('answer.sign')}
              <Conditional.If condition={!!signature}>
                <button
                  type="button"
                  onClick={() => setSignature('')}
                  className="text-brand focus-ring cursor-pointer rounded-sm font-bold"
                >
                  {t('answer.wipe')}
                </button>
              </Conditional.If>
            </span>
            <SignaturePad label={t('answer.pad')} path={signature} onChange={setSignature} />
          </div>
        </Conditional.Else>
      </Conditional>
      <div className="flex flex-wrap items-center gap-3">
        <PillButton type="submit" look={isNo ? 'deep' : 'brand'} disabled={isBusy || !isReady}>
          {t(isNo ? 'answer.sendNo' : 'answer.accept')}
        </PillButton>
        <PillButton look="quiet" onClick={() => setIsNo(!isNo)}>
          {t(isNo ? 'answer.back' : 'answer.decline')}
        </PillButton>
      </div>
    </form>
  );
};

const TellForm: FC<{ token: string; doc: SharedDoc['document']; isOwed: boolean; said: SharedDoc['said'] }> = ({
  token,
  doc,
  isOwed,
  said,
}) => {
  const { t, isBusy, tell } = useTelling(token, doc.language);
  const [body, setBody] = useState('');
  const left = leftOf(doc);
  const price = (amount: number) => formatPrice(amount, doc.currency, doc.language);

  const handlePaid = () => void tell(() => portalFor(token).tell(token, 'said_paid', '', left), t('tell.paidSent'));
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (body.trim() && (await tell(() => portalFor(token).tell(token, 'asked', body.trim()), t('tell.sent')))) setBody('');
  };

  return (
    <section className={PANEL}>
      <Conditional.If condition={isOwed}>
        <div className="border-border flex flex-wrap items-center justify-between gap-4 border-b pb-6">
          <div>
            <h2 className="type-section text-fg leading-6">{t('tell.paidTitle')}</h2>
            <p className="type-prose text-label mt-1">{t('tell.paidHint', { name: doc.sender.name })}</p>
          </div>
          <PillButton look="deep" disabled={isBusy} onClick={handlePaid}>
            {t('tell.paid', { amount: price(left) })}
          </PillButton>
        </div>
      </Conditional.If>
      <Conditional.If condition={said.length > 0}>
        <ul className="flex flex-col gap-3">
          {said.map((one, index) => (
            <li key={index} className="bg-quiet type-prose text-fg rounded-lg px-4 py-3">
              <p dir="auto" className="wrap-anywhere">
                {one.what === 'asked' ? one.detail.body : t('tell.youPaid', { amount: price(Number(one.detail.amount)) })}
              </p>
              <p className="type-body text-label mt-1">{formatDay(toDay(new Date(one.at)), doc.language)}</p>
            </li>
          ))}
        </ul>
      </Conditional.If>
      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2.5">
          <span className="type-strong-tall text-fg">{t('tell.ask', { name: doc.sender.name })}</span>
          <textarea
            value={body}
            rows={3}
            maxLength={1000}
            dir="auto"
            placeholder={t('tell.askHint')}
            onChange={(event) => setBody(event.target.value)}
            className={cn(BOX, 'h-auto py-3 leading-5 placeholder:opacity-60')}
          />
        </label>
        <PillButton type="submit" look="quiet" disabled={isBusy || !body.trim()} className="self-start">
          {t('tell.send')}
        </PillButton>
      </form>
    </section>
  );
};
