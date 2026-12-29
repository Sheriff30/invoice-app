import { type ChangeEvent, type DragEvent, type FC, useRef, useState } from 'react';

import { Checkbox } from '@components/ui';
import { Conditional } from '@components/utils';

import { type BankLine, isOpen, leftOf, type Match, matchBank, readStatement, writeCsv } from '@books';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation, useToast } from '@hooks/shared';

import { addDays, cn, formatDay, formatPrice } from '@utils';

import { FileUp } from 'lucide-react';

import { PillButton } from '../invoices/PillButton';
import { Nothing, Page, Panel, TEXT_BUTTON, useMoney } from '../parts';

type Row = Match & { key: number; isChosen: boolean };
const SURE = 75;
const MOST_BYTES = 2_000_000;

/** Sets a bank statement beside what is owed. The file is read here and goes nowhere. */
export const Bank: FC = () => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book, today } = useBook();
  const { money } = useMoney();
  const { toast } = useToast();
  const { isBusy, isDemo, run } = useBookActions();
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [isOver, setIsOver] = useState(false);

  const open = book.documents.filter(isOpen);
  const chosen = rows?.filter((row) => row.isChosen && row.doc) ?? [];

  const show = (lines: BankLine[]) => {
    if (!lines.length) {
      toast({ title: t('bank.unreadable'), tone: 'warning' });
      return;
    }
    // Money that is already in the books isn't taken twice.
    const isKnown = (line: BankLine) => book.payments.some((payment) => payment.paidOn === line.on && payment.amount === line.amount);
    const fresh = lines.filter((line) => !isKnown(line));
    setRows(matchBank(fresh, book).map((match, key) => ({ ...match, key, isChosen: match.sureness >= SURE })));
  };
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MOST_BYTES) toast({ title: t('bank.tooBig'), tone: 'warning' });
    else show(readStatement(await file.text()));
  };
  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    void handleFile(event.dataTransfer.files[0]);
  };
  /** A statement that could have come from a bank, about the invoices that are open now. */
  const handleSample = () => {
    const paid = open
      .slice(0, 4)
      .map((doc, index) => [
        addDays(today, -index),
        index % 2
          ? `FASTER PAYMENT ${(doc.client.name ?? '').toUpperCase()}`
          : `TRANSFER ${(doc.client.name ?? '').split(' ')[0].toUpperCase()} REF ${doc.code}`,
        index === 3 ? Number((leftOf(doc) / 2).toFixed(2)) : leftOf(doc),
      ]);
    const other = [
      [addDays(today, -2), 'CARD PAYMENT STATIONERY', -18.4],
      [addDays(today, -3), 'INTEREST', 1.12],
    ];
    show(readStatement(writeCsv([['Date', 'Description', 'Amount'], ...paid, ...other])));
  };
  const change = (key: number, next: Partial<Row>) =>
    setRows((now) => now?.map((row) => (row.key === key ? { ...row, ...next } : row)) ?? null);
  const handleDoc = (row: Row, id: string) => {
    const doc = open.find((one) => one.id === id) ?? null;
    change(row.key, { doc, isChosen: !!doc, amount: doc ? Math.min(row.line.amount, leftOf(doc)) : row.line.amount });
  };
  const handleRecord = async () => {
    const done = await run(
      async (store) => {
        for (const { doc, line, amount } of chosen)
          if (doc)
            await store.save('payments', {
              documentId: doc.id,
              paidOn: line.on,
              amount,
              method: 'transfer',
              reference: line.text.slice(0, 120),
            });
      },
      t('bank.recorded', { count: chosen.length }),
    );
    if (done) setRows(null);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsOver(true);
  };

  const handleChoose = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = '';
  };

  return (
    <Page title={tNav('bank')} hint={t('bank.hint')}>
      <Conditional.If condition={!rows}>
        <div
          onDragOver={handleDragOver}
          onDragLeave={() => setIsOver(false)}
          onDrop={handleDrop}
          className={cn(
            'rounded-panel flex flex-col items-center gap-5 border-2 border-dashed px-6 py-16 text-center transition-colors',
            isOver ? 'border-brand bg-quiet' : 'border-border',
          )}
        >
          <FileUp aria-hidden className="text-brand size-10" strokeWidth={1.25} />
          <div>
            <p className="type-section text-fg leading-6">{t('bank.drop')}</p>
            <p className="type-prose text-fg-muted mt-2 max-w-96 text-balance">{t('bank.dropHint')}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <PillButton onClick={() => input.current?.click()}>{t('bank.choose')}</PillButton>
            <Conditional.If condition={isDemo && open.length > 0}>
              <PillButton look="quiet" onClick={handleSample}>
                {t('bank.sample')}
              </PillButton>
            </Conditional.If>
          </div>
          <input
            ref={input}
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            aria-label={t('bank.choose')}
            tabIndex={-1}
            className="hidden"
            onChange={handleChoose}
          />
        </div>
      </Conditional.If>

      <Conditional.If condition={!!rows}>
        <Panel
          title={t('bank.found', { count: rows?.length ?? 0 })}
          hint={t('bank.foundHint')}
          action={
            <button type="button" onClick={() => setRows(null)} className={TEXT_BUTTON}>
              {t('bank.another')}
            </button>
          }
        >
          <ul>
            {rows?.map((row) => (
              <li
                key={row.key}
                className="border-border-subtle desktop:grid-cols-[auto_1fr_8rem_20rem] grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3 border-b py-4 last:border-0"
              >
                <Checkbox
                  checked={row.isChosen}
                  disabled={!row.doc}
                  className="bg-box data-[state=checked]:border-brand data-[state=checked]:bg-brand border-transparent text-white"
                  aria-label={t('bank.take', { amount: money(row.line.amount) })}
                  onCheckedChange={(isOn) => change(row.key, { isChosen: isOn === true })}
                />
                <div className="min-w-0">
                  <p dir="auto" className="type-strong-tall text-fg truncate text-left rtl:text-right">
                    {row.line.text || t('bank.noText')}
                  </p>
                  <p className="type-body text-fg-muted">{formatDay(row.line.on, currentLanguage)}</p>
                </div>
                <span className="type-strong text-fg text-end whitespace-nowrap">{money(row.line.amount, row.doc?.currency)}</span>
                <div className="desktop:col-auto col-span-2 col-start-2 flex items-center gap-3">
                  <select
                    aria-label={t('bank.for')}
                    value={row.doc?.id ?? ''}
                    onChange={(event) => handleDoc(row, event.target.value)}
                    className="type-body border-border bg-field text-fg focus-ring h-10 min-w-0 grow cursor-pointer truncate rounded-lg border px-3"
                  >
                    <option value="">{t('bank.nothing')}</option>
                    {open.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {`${doc.code} ${doc.client.name}, ${formatPrice(leftOf(doc), doc.currency, currentLanguage)}`}
                      </option>
                    ))}
                  </select>
                  <Conditional.If condition={row.sureness > 0}>
                    <span
                      className={cn(
                        'type-body w-16 text-end font-bold whitespace-nowrap',
                        row.sureness >= SURE ? 'text-good' : 'text-wait',
                      )}
                    >
                      {t(row.sureness >= SURE ? 'bank.sure' : 'bank.maybe')}
                    </span>
                  </Conditional.If>
                </div>
              </li>
            ))}
          </ul>
          <Conditional.If condition={!rows?.length}>
            <Nothing>{t('bank.allKnown')}</Nothing>
          </Conditional.If>
          <Conditional.If condition={!!rows?.length}>
            <PillButton disabled={isBusy || !chosen.length} onClick={() => void handleRecord()} className="self-end">
              {t('bank.record', { count: chosen.length })}
            </PillButton>
          </Conditional.If>
        </Panel>
      </Conditional.If>
    </Page>
  );
};
