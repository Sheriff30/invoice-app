import type { FC, ReactNode } from 'react';

import { Conditional } from '@components/utils';

import type { Doc } from '@app-types';
import { AGES, aging, byMonth, daysLate, forecast, isOpen, lastMonths, shownStatus } from '@books';

import { KitLink, useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { ArrowRight, BellRing, CircleHelp, Clock, FileCheck2, HandCoins } from 'lucide-react';

import { Timeline } from '../invoices/Timeline';
import { Figure, Nothing, Page, Panel, TEXT_BUTTON, useMoney } from '../parts';
import { MonthBars, WeekBars } from './charts';
import { hoursOf } from './unbilled';

const MONTHS = 12;
const LATEST = 12;
const FOUR_WEEKS = 4;
const AGE_COLOR = { notDue: 'bg-paid', to30: 'bg-pending', to60: 'bg-danger-light', to90: 'bg-danger', over90: 'bg-sum' } as const;

/** Where the money stands this morning, and what to do about it. */
export const Overview: FC = () => {
  const { t } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book, today } = useBook();
  const { money } = useMoney();
  const { run, isBusy } = useBookActions();

  const ages = aging(book, today);
  const owed = AGES.reduce((sum, age) => sum + ages[age].amount, 0);
  const late = owed - ages.notDue.amount;
  const lateCount = AGES.slice(1).reduce((sum, age) => sum + ages[age].docs.length, 0);
  const months = byMonth(book, lastMonths(today, MONTHS));
  const now = months[months.length - 1];
  const before = months[months.length - 2];
  const weeks = forecast(book, today);
  const soon = weeks.slice(0, FOUR_WEEKS).reduce((sum, week) => sum + week.expected + week.planned, 0);
  const hasNews = book.events.some((event) => !event.isSeen);

  return (
    <Page title={tNav('overview')} hint={t('overview.hint')}>
      <dl className="tablet:grid-cols-2 desktop:grid-cols-4 grid gap-4">
        <Figure
          label={t('overview.owed')}
          value={money(owed)}
          hint={t('overview.openCount', { count: book.documents.filter(isOpen).length })}
        />
        <Figure
          label={t('overview.late')}
          value={money(late)}
          tone={late ? 'bad' : 'plain'}
          hint={t('overview.lateCount', { count: lateCount })}
        />
        <Figure
          label={t('overview.receivedNow')}
          value={money(now.received)}
          hint={t('overview.before', { amount: money(before.received) })}
        />
        <Figure label={t('overview.soon')} value={money(soon)} hint={t('overview.soonHint')} />
      </dl>

      <Todo />

      <Panel title={t('forecast.title')} hint={t('forecast.hint')}>
        <WeekBars weeks={weeks} />
      </Panel>

      <Panel title={t('overview.year')}>
        <MonthBars months={months} />
      </Panel>

      <div className="desktop:grid-cols-2 grid items-start gap-6">
        <Panel title={t('aging.title')}>
          <Conditional>
            <Conditional.If condition={owed > 0}>
              <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full">
                {AGES.filter((age) => ages[age].amount > 0).map((age) => (
                  <span key={age} className={AGE_COLOR[age]} style={{ width: `${(ages[age].amount / owed) * 100}%` }} />
                ))}
              </div>
              <dl className="flex flex-col gap-3">
                {AGES.map((age) => (
                  <div key={age} className="type-body text-fg-muted flex items-center gap-3">
                    <span aria-hidden className={cn('size-2.5 rounded-full', AGE_COLOR[age])} />
                    <dt className="grow">{t(`aging.${age}`)}</dt>
                    <dd className="text-fg font-bold">{money(ages[age].amount)}</dd>
                  </div>
                ))}
              </dl>
            </Conditional.If>
            <Conditional.Else>
              <Nothing>{t('aging.none')}</Nothing>
            </Conditional.Else>
          </Conditional>
        </Panel>
        <Panel
          title={t('overview.latest')}
          action={
            <Conditional.If condition={hasNews}>
              <button type="button" disabled={isBusy} onClick={() => void run((store) => store.seeEvents())} className={TEXT_BUTTON}>
                {t('overview.seen')}
              </button>
            </Conditional.If>
          }
        >
          <Timeline events={book.events.slice(0, LATEST)} docs={new Map(book.documents.map((doc) => [doc.id, doc]))} />
        </Panel>
      </div>
    </Page>
  );
};

type Task = { key: string; icon: typeof Clock; text: ReactNode; href: string; tone?: 'bad' };
const MOST_TASKS = 6;

/** What needs a hand, the most pressing first. */
const Todo: FC = () => {
  const { t } = useAppTranslation('books');
  const { book, today } = useBook();
  const docs = new Map(book.documents.map((doc) => [doc.id, doc]));
  const linkTo = (doc: Doc) => `${FULL_ROUTES_PATH.INVOICES.VIEW}/${doc.code}`;

  // Said by a client and not looked at yet.
  const said = book.events
    .filter((event) => !event.isSeen && (event.what === 'said_paid' || event.what === 'asked'))
    .flatMap((event): Task[] => {
      const doc = docs.get(event.documentId);
      if (!doc) return [];
      const what = event.what === 'asked' ? 'asked' : 'saidPaid';
      return [
        {
          key: `e${event.id}`,
          icon: what === 'asked' ? CircleHelp : HandCoins,
          text: t(`todo.${what}`, { name: doc.client.name, code: doc.code }),
          href: linkTo(doc),
        },
      ];
    });
  const accepted = book.documents
    .filter((doc) => doc.kind === 'quote' && doc.status === 'accepted' && !book.documents.some((one) => one.sourceId === doc.id))
    .map((doc): Task => ({
      key: doc.id,
      icon: FileCheck2,
      text: t('todo.accepted', { name: doc.client.name, code: doc.code }),
      href: linkTo(doc),
    }));
  const lastReminder = new Map<string, string>();
  for (const event of book.events)
    if (event.what === 'reminded' && !lastReminder.has(event.documentId)) lastReminder.set(event.documentId, event.at);
  const late = book.documents
    .filter((doc) => shownStatus(doc, today) === 'overdue')
    .toSorted((a, b) => daysLate(b, today) - daysLate(a, today))
    .map((doc): Task => {
      const count = daysLate(doc, today);
      return {
        key: doc.id,
        icon: BellRing,
        tone: 'bad',
        text: t(lastReminder.has(doc.id) ? 'todo.lateAgain' : 'todo.late', { name: doc.client.name, code: doc.code, count }),
        href: linkTo(doc),
      };
    });
  const hours = book.projects.flatMap((project): Task[] => {
    const count = Math.round(
      hoursOf(book.entries.filter((entry) => entry.projectId === project.id && !entry.documentId && !entry.startedAt)),
    );
    return count >= 8
      ? [{ key: project.id, icon: Clock, text: t('todo.hours', { name: project.name, count }), href: FULL_ROUTES_PATH.BOOKS.TIME }]
      : [];
  });
  const tasks = [...said, ...accepted, ...late, ...hours];

  return (
    <Panel title={t('todo.title')} hint={tasks.length ? t('todo.hint', { count: tasks.length }) : undefined}>
      <ul className="flex flex-col">
        {tasks.slice(0, MOST_TASKS).map(({ key, icon: Icon, text, href, tone }) => (
          <li key={key} className="border-border-subtle border-b last:border-0">
            <KitLink href={href} className="group focus-ring -mx-2 flex min-h-13 items-center gap-4 rounded-lg px-2 py-2">
              <Icon aria-hidden className={cn('size-5 shrink-0', tone === 'bad' ? 'text-danger' : 'text-brand')} strokeWidth={1.75} />
              <span className="type-strong-tall text-fg group-hover:text-brand grow transition-colors">{text}</span>
              <ArrowRight aria-hidden className="text-nav-icon size-4 shrink-0 rtl:-scale-x-100" strokeWidth={2} />
            </KitLink>
          </li>
        ))}
      </ul>
      <Conditional.If condition={!tasks.length}>
        <Nothing>{t('todo.none')}</Nothing>
      </Conditional.If>
    </Panel>
  );
};
