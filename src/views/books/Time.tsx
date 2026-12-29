import { type FC, type FormEvent, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Entry, Project } from '@app-types';

import { useBook, useKitNavigate } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation, useNow } from '@hooks/shared';

import { addDays, cn, formatDay, formatPrice } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Pencil, Play, Square } from 'lucide-react';

import { PillButton } from '../invoices/PillButton';
import { ICON_BUTTON, Nothing, Page, Panel, TEXT_BUTTON } from '../parts';
import { PROJECT_COLORS } from './projectColors';
import { EntryForm, ProjectForm } from './TimeForms';
import { billThem, hoursOf, unbilledOf } from './unbilled';

const SECOND = 1000;
const MINUTE = 60;
const DAYS_SHOWN = 10;

const clock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
const duration = (minutes: number) => `${Math.floor(minutes / MINUTE)}:${String(minutes % MINUTE).padStart(2, '0')}`;

/** Hours as they are worked, and turned into invoices. */
export const Time: FC = () => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book, today } = useBook();
  const [editing, setEditing] = useState<{ entry?: Entry } | null>(null);
  const [project, setProject] = useState<{ project?: Project } | null>(null);

  const projects = new Map(book.projects.map((one) => [one.id, one]));
  const done = book.entries.filter((entry) => !entry.startedAt);
  const days = [...Map.groupBy(done, (entry) => entry.workedOn)].toSorted(([a], [b]) => (a < b ? 1 : -1)).slice(0, DAYS_SHOWN);
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - weekday));
  const weekHours = hoursOf(done.filter((entry) => entry.workedOn >= week[0]));
  const most = Math.max(1, ...week.map((day) => hoursOf(done.filter((entry) => entry.workedOn === day))));

  return (
    <Page
      title={tNav('time')}
      hint={t('time.week', { count: weekHours })}
      actions={
        <PillButton look="quiet" onClick={() => setEditing({})}>
          {t('time.addByHand')}
        </PillButton>
      }
    >
      <Clock />

      <Panel title={t('time.thisWeek')}>
        <ol className="flex h-32 gap-2">
          {week.map((day) => {
            const theirs = done.filter((entry) => entry.workedOn === day);
            const hours = hoursOf(theirs);
            return (
              <li key={day} className="flex min-w-0 grow basis-0 flex-col items-center justify-end gap-2">
                <span className="type-error text-fg">{hours ? duration(theirs.reduce((sum, entry) => sum + entry.minutes, 0)) : ''}</span>
                <span
                  aria-hidden
                  className="flex w-full max-w-14 flex-col-reverse overflow-hidden rounded-t-md"
                  style={{ height: `${(hours / most) * 62}%` }}
                >
                  {theirs.map((entry) => (
                    <span
                      key={entry.id}
                      className={PROJECT_COLORS[projects.get(entry.projectId)?.color ?? 0]}
                      style={{ flexGrow: entry.minutes }}
                    />
                  ))}
                </span>
                <span className={cn('type-error', day === today ? 'text-brand' : 'text-label')}>
                  {new Intl.DateTimeFormat(currentLanguage === 'ar' ? 'ar-EG' : 'en-GB', {
                    weekday: currentLanguage === 'ar' ? 'narrow' : 'short',
                    timeZone: 'UTC',
                  }).format(new Date(day))}
                </span>
              </li>
            );
          })}
        </ol>
      </Panel>

      <Projects onEdit={(one) => setProject({ project: one })} onNew={() => setProject({})} />

      <Panel title={t('time.latest')}>
        <div className="flex flex-col gap-7">
          {days.map(([day, entries]) => (
            <section key={day} aria-label={formatDay(day, currentLanguage)}>
              <h3 className="type-line text-label flex justify-between">
                <span>{day === today ? t('today') : formatDay(day, currentLanguage)}</span>
                <span className="text-fg font-bold">{duration(entries.reduce((sum, entry) => sum + entry.minutes, 0))}</span>
              </h3>
              <ul className="mt-2">
                {entries.map((entry) => {
                  const its = projects.get(entry.projectId);
                  return (
                    <li key={entry.id} className="border-border-subtle flex min-h-12 items-center gap-3 border-b last:border-0">
                      <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', PROJECT_COLORS[its?.color ?? 0])} />
                      <p className="type-body text-fg-muted min-w-0 grow truncate">
                        <bdi className="text-fg font-bold">{entry.note || its?.name}</bdi> <bdi>{entry.note ? its?.name : ''}</bdi>
                      </p>
                      <Conditional.If condition={!!entry.documentId}>
                        <span className="type-body text-good">{t('time.billed')}</span>
                      </Conditional.If>
                      <span className="type-strong text-fg">{duration(entry.minutes)}</span>
                      <button
                        type="button"
                        disabled={!!entry.documentId}
                        aria-label={t('time.edit')}
                        onClick={() => setEditing({ entry })}
                        className={ICON_BUTTON}
                      >
                        <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <Conditional.If condition={!days.length}>
          <Nothing>{t('time.none')}</Nothing>
        </Conditional.If>
      </Panel>

      <Conditional.If condition={!!editing}>
        <EntryForm entry={editing?.entry} open onOpenChange={() => setEditing(null)} />
      </Conditional.If>
      <Conditional.If condition={!!project}>
        <ProjectForm project={project?.project} open onOpenChange={() => setProject(null)} />
      </Conditional.If>
    </Page>
  );
};

/** The one clock. It keeps running with the page closed: what is stored is when it started. */
const Clock: FC = () => {
  const { t } = useAppTranslation('books');
  const { book, today } = useBook();
  const { isBusy, save, remove } = useBookActions();
  const now = useNow(SECOND);
  const running = book.entries.find((entry) => entry.startedAt);
  const open = book.projects.filter((project) => !project.isDone);
  const [picked, setPicked] = useState('');
  // The first one until another is picked; a project may be added, or finished, meanwhile.
  const projectId = open.find((project) => project.id === picked)?.id ?? open[0]?.id ?? '';
  const [note, setNote] = useState('');
  const seconds = running?.startedAt ? Math.max(0, Math.floor((now.getTime() - Date.parse(running.startedAt)) / SECOND)) : 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!running) {
      await save('entries', { projectId, note: note.trim(), workedOn: today, startedAt: new Date().toISOString() });
      return;
    }
    // Under a minute is a slip of the finger.
    const minutes = Math.min(1440, Math.round(seconds / MINUTE));
    if (!minutes) await remove('entries', running.id, t('time.tooShort'));
    else await save('entries', { ...running, minutes, startedAt: null }, t('time.stopped', { time: duration(minutes) }));
    setNote('');
  };

  if (!open.length && !running) return null;
  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className={cn(
        'bg-surface shadow-panel rounded-panel flex flex-wrap items-center gap-4 border p-4',
        running ? 'border-brand' : 'border-transparent',
      )}
    >
      <select
        aria-label={t('time.project')}
        value={running?.projectId ?? projectId}
        disabled={!!running}
        onChange={(event) => setPicked(event.target.value)}
        className="type-strong bg-quiet text-fg focus-ring h-12 max-w-full cursor-pointer rounded-full px-5 disabled:cursor-default"
      >
        {(running ? book.projects : open).map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <input
        value={running?.note ?? note}
        readOnly={!!running}
        maxLength={200}
        dir="auto"
        aria-label={t('time.note')}
        placeholder={t('time.what')}
        onChange={(event) => setNote(event.target.value)}
        className="type-strong text-fg placeholder:text-label h-12 min-w-40 grow bg-transparent px-2 outline-none placeholder:font-medium"
      />
      <output
        aria-label={t('time.running')}
        dir="ltr"
        className={cn('type-heading w-32 text-center tabular-nums', running ? 'text-brand' : 'text-label')}
      >
        {clock(seconds)}
      </output>
      <PillButton type="submit" look={running ? 'danger' : 'brand'} disabled={isBusy} className="gap-2.5">
        <Conditional>
          <Conditional.If condition={!!running}>
            <Square aria-hidden className="size-4 fill-current" />
            {t('time.stop')}
          </Conditional.If>
          <Conditional.Else>
            <Play aria-hidden className="size-4 fill-current" />
            {t('time.start')}
          </Conditional.Else>
        </Conditional>
      </PillButton>
    </form>
  );
};

type ProjectsProps = { onEdit: (project: Project) => void; onNew: () => void };
const Projects: FC<ProjectsProps> = ({ onEdit, onNew }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { book, today } = useBook();
  const navigate = useKitNavigate();
  const { isBusy, run } = useBookActions();

  const handleBill = async (project: Project) => {
    const client = book.clients.find((one) => one.id === project.clientId);
    if (!client) return;
    const whole = unbilledOf(book, client.id);
    const made = await run(
      (store) =>
        billThem(store, book, today, client, { ...whole, hours: whole.hours.filter((one) => one.project.id === project.id), expenses: [] }),
      t('unbilled.made'),
    );
    if (made) navigate(`${FULL_ROUTES_PATH.INVOICES.VIEW}/${made.value.code}`);
  };

  return (
    <Panel
      title={t('projects.title')}
      action={
        <button type="button" onClick={onNew} className={TEXT_BUTTON}>
          {t('projects.new')}
        </button>
      }
    >
      <ul className="tablet:grid-cols-2 desktop:grid-cols-3 grid gap-4">
        {book.projects
          .toSorted((a, b) => Number(a.isDone) - Number(b.isDone))
          .map((project) => {
            const entries = book.entries.filter((entry) => entry.projectId === project.id && !entry.startedAt);
            const hours = hoursOf(entries);
            const free = hoursOf(entries.filter((entry) => !entry.documentId));
            const share = project.budgetHours ? hours / project.budgetHours : 0;
            const client = book.clients.find((one) => one.id === project.clientId);
            return (
              <li
                key={project.id}
                className={cn('border-border rounded-panel flex flex-col gap-4 border p-5', project.isDone && 'opacity-60')}
              >
                <div className="flex items-start gap-3">
                  <span aria-hidden className={cn('mt-1.5 size-3 shrink-0 rounded-full', PROJECT_COLORS[project.color])} />
                  <div className="min-w-0 grow">
                    <h3 className="type-strong-tall text-fg truncate">
                      <bdi>{project.name}</bdi>
                    </h3>
                    <p className="type-body text-fg-muted truncate">
                      <bdi>{client?.name}</bdi>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={t('projects.edit', { name: project.name })}
                    onClick={() => onEdit(project)}
                    className={cn(ICON_BUTTON, '-me-2 -mt-2')}
                  >
                    <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
                  </button>
                </div>
                <div>
                  <p className="type-body text-fg-muted flex justify-between gap-2">
                    <span>
                      {project.budgetHours ? t('projects.of', { hours, budget: project.budgetHours }) : t('hours', { count: hours })}
                    </span>
                    <span>{t('projects.perHour', { amount: formatPrice(project.rate, project.currency, currentLanguage) })}</span>
                  </p>
                  <Conditional.If condition={!!project.budgetHours}>
                    <div aria-hidden className="bg-box mt-2 h-1.5 overflow-hidden rounded-full">
                      <div
                        className={cn('h-full rounded-full', share > 1 ? 'bg-danger' : PROJECT_COLORS[project.color])}
                        style={{ width: `${Math.min(100, share * 100)}%` }}
                      />
                    </div>
                  </Conditional.If>
                </div>
                <Conditional.If condition={free > 0 && !!client}>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleBill(project)}
                    className={cn(TEXT_BUTTON, 'mt-auto self-start')}
                  >
                    {t('projects.bill', { count: free, amount: formatPrice(free * project.rate, project.currency, currentLanguage) })}
                  </button>
                </Conditional.If>
              </li>
            );
          })}
      </ul>
      <Conditional.If condition={!book.projects.length}>
        <Nothing>{t('projects.none')}</Nothing>
      </Conditional.If>
    </Panel>
  );
};
