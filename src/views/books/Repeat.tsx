import { type FC, useState } from 'react';

import { parseAsString, useQueryState } from 'nuqs';

import { Switch } from '@components/ui';
import { Conditional } from '@components/utils';

import type { Every, Schedule } from '@app-types';
import { nextDates, sumsOf } from '@books';

import { KitLink, useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { addDays, cn, formatDay, formatPrice } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Pencil } from 'lucide-react';

import { InvoiceCode } from '../invoices/InvoiceCode';
import { ChoiceField, DayField, ICON_BUTTON, Nothing, Page, Panel, SideForm, SwitchField, TEXT_BUTTON } from '../parts';

const EVERY: Every[] = ['week', 'month', 'quarter', 'year'];
const AHEAD = 4;
const LATEST = 5;

/** Bills that make themselves. They begin as an ordinary invoice, repeated. */
export const Repeat: FC = () => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book } = useBook();
  const { isBusy, save } = useBookActions();
  const [open, setOpen] = useQueryState('open', parseAsString);
  const editing = book.schedules.find((schedule) => schedule.id === open);

  return (
    <Page title={tNav('repeat')} hint={t('repeat.hint')}>
      <ul className="flex flex-col gap-4">
        {book.schedules.map((schedule) => {
          const { template } = schedule;
          const made = book.documents.filter((doc) => doc.scheduleId === schedule.id).slice(0, LATEST);
          return (
            <li key={schedule.id}>
              <Panel className={cn(!schedule.isOn && 'opacity-70')}>
                <div className="flex flex-wrap items-start gap-4">
                  <div className="min-w-0 grow">
                    <h2 className="type-section text-fg leading-6">
                      <bdi>{template.description || template.items[0]?.name}</bdi>
                    </h2>
                    <p className="type-body text-fg-muted mt-1">
                      <bdi>{template.client.name}</bdi>
                    </p>
                  </div>
                  <p className="text-end">
                    <span className="type-section text-fg block leading-6">
                      {formatPrice(sumsOf(template.items, template.discount).total, template.currency, currentLanguage)}
                    </span>
                    <span className="type-body text-fg-muted">{t(`repeat.every.${schedule.every}`)}</span>
                  </p>
                  <span className="flex items-center gap-1">
                    <Switch
                      checked={schedule.isOn}
                      disabled={isBusy}
                      aria-label={t('repeat.isOn')}
                      onCheckedChange={(isOn) => void save('schedules', { ...schedule, isOn })}
                    />
                    <button type="button" aria-label={t('repeat.edit')} onClick={() => void setOpen(schedule.id)} className={ICON_BUTTON}>
                      <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
                    </button>
                  </span>
                </div>
                <Conditional.If condition={schedule.isOn}>
                  <ol className="flex flex-wrap gap-2">
                    {nextDates(schedule, AHEAD).map((day, index) => (
                      <li
                        key={day}
                        className={cn('type-body rounded-full px-3.5 py-1.5', index ? 'bg-quiet text-quiet-fg' : 'bg-brand text-white')}
                      >
                        {formatDay(day, currentLanguage)}
                      </li>
                    ))}
                  </ol>
                </Conditional.If>
                <p className="type-body text-fg-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                  {t(schedule.isSent ? 'repeat.goesOut' : 'repeat.waits')} {t('repeat.made', { count: schedule.made })}
                  {made.map((doc) => (
                    <KitLink
                      key={doc.id}
                      href={`${FULL_ROUTES_PATH.INVOICES.VIEW}/${doc.code}`}
                      className="focus-ring rounded-sm hover:underline"
                    >
                      <InvoiceCode code={doc.code} className="type-body text-fg font-bold" />
                    </KitLink>
                  ))}
                </p>
              </Panel>
            </li>
          );
        })}
      </ul>
      <Conditional.If condition={!book.schedules.length}>
        <Nothing
          action={
            <KitLink href={FULL_ROUTES_PATH.HOME.INDEX} className={TEXT_BUTTON}>
              {t('repeat.toInvoices')}
            </KitLink>
          }
        >
          {t('repeat.none')}
        </Nothing>
      </Conditional.If>
      <Conditional.If condition={!!editing}>
        <ScheduleGate schedule={editing} onClose={() => void setOpen(null)} />
      </Conditional.If>
    </Page>
  );
};

const ScheduleGate: FC<{ schedule?: Schedule; onClose: () => void }> = ({ schedule, onClose }) => {
  if (!schedule) return null;
  return <ScheduleForm schedule={schedule} onClose={onClose} />;
};

const ScheduleForm: FC<{ schedule: Schedule; onClose: () => void }> = ({ schedule, onClose }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { today } = useBook();
  const { isBusy, save, remove } = useBookActions();
  const [draft, setDraft] = useState(schedule);
  const tomorrow = addDays(today, 1);

  const handleSave = async () => {
    // The day it starts on is the day of the month it keeps to.
    const anchor = draft.nextOn === schedule.nextOn ? schedule.anchor : Number(draft.nextOn.slice(8));
    if (await save('schedules', { ...draft, anchor }, t('repeat.saved'))) onClose();
  };
  const handleDelete = async () => {
    if (await remove('schedules', schedule.id, t('repeat.deleted'))) onClose();
  };

  return (
    <SideForm
      open
      onOpenChange={onClose}
      title={t('repeat.editTitle')}
      hint={t('repeat.editHint')}
      isBusy={isBusy}
      onSave={() => void handleSave()}
      aside={
        <button type="button" disabled={isBusy} onClick={() => void handleDelete()} className={cn(TEXT_BUTTON, 'text-danger!')}>
          {t('delete')}
        </button>
      }
    >
      <ChoiceField
        label={t('repeat.howOften')}
        value={draft.every}
        onChange={(every) => setDraft({ ...draft, every })}
        options={EVERY.map((one) => ({ value: one, label: t(`repeat.every.${one}`) }))}
      />
      <DayField
        label={t('repeat.next')}
        value={draft.nextOn}
        onChange={(nextOn) => setDraft({ ...draft, nextOn: nextOn < tomorrow ? tomorrow : nextOn })}
      />
      <SwitchField
        label={t('repeat.ends')}
        checked={!!draft.untilOn}
        onChange={(isOn) => setDraft({ ...draft, untilOn: isOn ? addDays(draft.nextOn, 365) : null })}
      />
      <Conditional.If condition={!!draft.untilOn}>
        <DayField label={t('repeat.last')} value={draft.untilOn ?? draft.nextOn} onChange={(untilOn) => setDraft({ ...draft, untilOn })} />
      </Conditional.If>
      <SwitchField
        label={t('repeat.sendItself')}
        hint={t('repeat.sendItselfHint')}
        checked={draft.isSent}
        onChange={(isSent) => setDraft({ ...draft, isSent })}
      />
      <div>
        <p className="type-line text-label">{t('repeat.then')}</p>
        <ul className="type-body text-fg mt-3 flex flex-col gap-1.5">
          {nextDates({ ...draft, anchor: Number(draft.nextOn.slice(8)) }, AHEAD).map((day) => (
            <li key={day}>{formatDay(day, currentLanguage)}</li>
          ))}
        </ul>
      </div>
    </SideForm>
  );
};
