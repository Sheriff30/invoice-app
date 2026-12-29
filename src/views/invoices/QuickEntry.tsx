import { type FC, type FormEvent, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Doc, DocForSave, DocKind } from '@app-types';
import { readQuickEntry, sumsOf } from '@books';

import { useBook, useKitNavigate } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { addDays, formatDay } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { CornerDownLeft, Sparkles } from 'lucide-react';

import { TEXT_BUTTON } from '../parts';
import { useMoney } from '../parts/useMoney';
import { newDoc } from './docDefaults';

/** An invoice typed the way it would be said. What was understood shows as it is typed; Enter makes it a draft. */
export const QuickEntry: FC<{ kind: DocKind }> = ({ kind }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { book, today } = useBook();
  const { money } = useMoney();
  const navigate = useKitNavigate();
  const { isBusy, run } = useBookActions();
  const [text, setText] = useState('');

  const read = readQuickEntry(text, book.clients, { tax: book.settings.tax });
  const base = newDoc(book, today, kind, read.client);
  const currency = read.currency ?? base.currency;
  const dueOn = read.terms === undefined ? base.dueOn : addDays(today, read.terms);
  const { total } = sumsOf(read.items, read.discount ?? null);
  const who = read.client?.name ?? read.newClient;
  const isReady = read.items.length > 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isReady || isBusy) return;
    const made = await run(
      async (store): Promise<Doc> => {
        const client = read.newClient ? await store.save('clients', { name: read.newClient, currency }) : read.client;
        const doc: DocForSave = {
          ...newDoc(book, today, kind, client),
          currency,
          dueOn,
          items: read.items,
          discount: read.discount ?? null,
          description: read.items[0].name.slice(0, 200),
        };
        return store.save('documents', doc);
      },
      t(`quick.made.${kind}`),
    );
    if (!made) return;
    setText('');
    navigate(`${FULL_ROUTES_PATH.INVOICES.VIEW}/${made.value.code}`);
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="bg-surface shadow-panel rounded-panel focus-within:border-brand border border-transparent transition-colors"
    >
      <label className="flex h-14 items-center gap-3.5 px-5">
        <Sparkles aria-hidden className="text-brand size-4.5 shrink-0" strokeWidth={1.75} />
        <span className="sr-only">{t('quick.label')}</span>
        <input
          value={text}
          maxLength={400}
          dir="auto"
          autoComplete="off"
          placeholder={t('quick.placeholder')}
          onChange={(event) => setText(event.target.value)}
          className="type-strong text-fg placeholder:text-label h-full min-w-0 grow bg-transparent outline-none placeholder:font-medium"
        />
      </label>
      <Conditional.If condition={text.trim().length > 2}>
        <div aria-live="polite" className="border-border-subtle flex flex-wrap items-center gap-x-6 gap-y-3 border-t px-5 py-4">
          <Conditional>
            <Conditional.If condition={isReady}>
              <ul className="type-body text-fg-muted flex min-w-0 grow flex-col gap-1.5">
                {read.items.map((item, index) => (
                  <li key={index}>
                    <bdi className="text-fg font-bold">{item.name}</bdi>{' '}
                    <bdi dir="ltr">
                      {item.quantity} × {money(item.price, currency)}
                    </bdi>
                  </li>
                ))}
              </ul>
              <dl className="type-body text-fg-muted flex flex-wrap gap-x-6 gap-y-2">
                <div>
                  <dt>{t('quick.for')}</dt>
                  <dd className="text-fg mt-1 font-bold">
                    <bdi>{who ?? t('quick.nobody')}</bdi>
                    <Conditional.If condition={!!read.newClient}>
                      <span className="text-brand ms-1.5">{t('quick.new')}</span>
                    </Conditional.If>
                  </dd>
                </div>
                <div>
                  <dt>{t(kind === 'quote' ? 'quick.until' : 'quick.due')}</dt>
                  <dd className="text-fg mt-1 font-bold">{formatDay(dueOn, currentLanguage)}</dd>
                </div>
                <div>
                  <dt>{t('quick.total')}</dt>
                  <dd className="text-fg mt-1 font-bold">{money(total, currency)}</dd>
                </div>
              </dl>
              <button type="submit" disabled={isBusy} className={TEXT_BUTTON}>
                {t('quick.make')}
                <CornerDownLeft aria-hidden className="size-4 rtl:-scale-x-100" strokeWidth={2} />
              </button>
            </Conditional.If>
            <Conditional.Else>
              <p className="type-body text-fg-muted">{t('quick.hint')}</p>
            </Conditional.Else>
          </Conditional>
        </div>
      </Conditional.If>
    </form>
  );
};
