import { type FC, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Month, Week } from '@books';

import { useAppTranslation } from '@hooks/shared';

import { cn, formatDay } from '@utils';

import { useMoney } from '../parts';

const SERIES = [
  { key: 'billed', color: 'bg-brand' },
  { key: 'received', color: 'bg-paid' },
  { key: 'spent', color: 'bg-box' },
] as const;

const short = (amount: number, language: string) =>
  new Intl.NumberFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { notation: 'compact', maximumFractionDigits: 1 }).format(amount);

/** A year of months: billed, received and spent. The numbers of the month under the pointer, or the last one, are written out. */
export const MonthBars: FC<{ months: Month[] }> = ({ months }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { money } = useMoney();
  const [chosen, setChosen] = useState(months.length - 1);
  const most = Math.max(1, ...months.flatMap(({ billed, received, spent }) => [billed, received, spent]));
  const nameOf = (month: string, length: 'short' | 'long') =>
    new Intl.DateTimeFormat(currentLanguage === 'ar' ? 'ar-EG' : 'en-GB', { month: length }).format(new Date(`${month}-15T12:00`));
  const current = months[chosen];

  return (
    <div className="flex flex-col gap-5">
      <div aria-live="polite" className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <p className="type-strong text-fg w-24">{nameOf(current.month, 'long')}</p>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {SERIES.map(({ key, color }) => (
            <div key={key}>
              <dt className="type-line text-label flex items-center gap-2">
                <span aria-hidden className={cn('size-2.5 rounded-full', color)} />
                {t(`overview.${key}`)}
              </dt>
              <dd className="type-strong text-fg mt-2">{money(current[key])}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ol className="tablet:gap-2.5 flex h-48 items-stretch gap-1">
        {months.map((month, index) => (
          <li key={month.month} className="flex min-w-0 grow basis-0">
            <button
              type="button"
              aria-pressed={index === chosen}
              onClick={() => setChosen(index)}
              onPointerEnter={() => setChosen(index)}
              onFocus={() => setChosen(index)}
              className={cn(
                'focus-ring relative flex w-full cursor-pointer flex-col justify-end gap-2 rounded-lg px-0.5 pt-2 pb-1 transition-colors',
                index === chosen && 'bg-quiet',
              )}
            >
              <span className="sr-only">{`${nameOf(month.month, 'long')}: ${SERIES.map(({ key }) => `${t(`overview.${key}`)} ${money(month[key])}`).join(', ')}`}</span>
              <span aria-hidden className="flex min-h-0 grow items-end justify-center gap-0.5">
                {SERIES.map(({ key, color }) => (
                  <span
                    key={key}
                    className={cn('w-full max-w-3 rounded-t-sm', color)}
                    style={{ height: `${Math.max(month[key] ? 1.5 : 0, (Math.max(0, month[key]) / most) * 100)}%` }}
                  />
                ))}
              </span>
              <span aria-hidden className="type-error text-label text-center">
                {nameOf(month.month, 'short')}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
};

/** The weeks ahead: what is likely to come in, and from whom. */
export const WeekBars: FC<{ weeks: Week[] }> = ({ weeks }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { money } = useMoney();
  const first = Math.max(
    0,
    weeks.findIndex((week) => week.expected + week.planned > 0),
  );
  const [chosen, setChosen] = useState(first);
  const most = Math.max(1, ...weeks.map((week) => week.expected + week.planned));
  const week = weeks[chosen];

  return (
    <div className="tablet:grid-cols-2 grid gap-8">
      <ol className="flex flex-col gap-1.5">
        {weeks.map((one, index) => {
          const sum = one.expected + one.planned;
          return (
            <li key={one.from}>
              <button
                type="button"
                aria-pressed={index === chosen}
                onClick={() => setChosen(index)}
                className={cn(
                  'focus-ring grid w-full cursor-pointer grid-cols-[4.5rem_1fr_3.5rem] items-center gap-3 rounded-lg px-2 py-1.5 text-start transition-colors',
                  index === chosen ? 'bg-quiet' : 'hover:bg-quiet',
                )}
              >
                <span className="type-line text-label">{formatDay(one.from, currentLanguage).slice(0, -5)}</span>
                <span aria-hidden className="flex h-3 gap-0.5">
                  <span className="bg-brand h-full rounded-sm" style={{ width: `${(one.expected / most) * 100}%` }} />
                  <span className="bg-brand/35 h-full rounded-sm" style={{ width: `${(one.planned / most) * 100}%` }} />
                </span>
                <span className="type-line text-fg text-end font-bold">{sum ? short(sum, currentLanguage) : '\u2013'}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div aria-live="polite">
        <p className="type-line text-label">
          {t('forecast.week', { from: formatDay(week.from, currentLanguage), to: formatDay(week.to, currentLanguage) })}
        </p>
        <p className="type-heading text-fg mt-3">{money(week.expected + week.planned)}</p>
        <ul className="mt-5 flex flex-col gap-3">
          {week.invoices.map(({ doc, on, home, due }) => (
            <li key={`${doc.id}-${due}`} className="type-body text-fg-muted flex justify-between gap-4">
              <span className="min-w-0 truncate">
                <bdi className="text-fg font-bold">{doc.client.name}</bdi> {formatDay(on, currentLanguage).slice(0, -5)}
              </span>
              <span className="text-fg font-bold whitespace-nowrap">{money(home)}</span>
            </li>
          ))}
          <Conditional.If condition={week.planned > 0}>
            <li className="type-body text-fg-muted flex justify-between gap-4">
              <span>{t('forecast.planned')}</span>
              <span className="text-fg font-bold">{money(week.planned)}</span>
            </li>
          </Conditional.If>
        </ul>
        <Conditional.If condition={!week.invoices.length && !week.planned}>
          <p className="type-body text-fg-muted mt-4">{t('forecast.nothing')}</p>
        </Conditional.If>
      </div>
    </div>
  );
};
