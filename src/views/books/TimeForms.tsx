import { type FC, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Entry, Project } from '@app-types';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { CURRENCIES } from '@constants';
import { cn } from '@utils';

import { ChoiceField, DayField, NumberField, SideForm, SwitchField, TEXT_BUTTON, TextField } from '../parts';
import { PROJECT_COLORS } from './projectColors';

type EntryFormProps = { entry?: Entry; open: boolean; onOpenChange: (open: boolean) => void };

/** "1:30", "1.5" and "90m" are all an hour and a half. */
export function readDuration(text: string): number {
  const colon = /^\s*(\d{1,2}):(\d{1,2})\s*$/.exec(text);
  if (colon) return Number(colon[1]) * 60 + Number(colon[2]);
  const minutes = /^\s*(\d+)\s*m/i.exec(text);
  if (minutes) return Number(minutes[1]);
  return Math.round((Number.parseFloat(text) || 0) * 60);
}

export const EntryForm: FC<EntryFormProps> = ({ entry, open, onOpenChange }) => {
  const { t } = useAppTranslation('books');
  const { book, today } = useBook();
  const { isBusy, save, remove } = useBookActions();
  const [projectId, setProjectId] = useState(entry?.projectId ?? book.projects.find((project) => !project.isDone)?.id ?? '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [workedOn, setWorkedOn] = useState(entry?.workedOn ?? today);
  const [time, setTime] = useState(entry ? `${Math.floor(entry.minutes / 60)}:${String(entry.minutes % 60).padStart(2, '0')}` : '1:00');
  const minutes = readDuration(time);

  const handleSave = async () => {
    if (await save('entries', { ...entry, projectId, note: note.trim(), workedOn, minutes, startedAt: null }, t('time.saved')))
      onOpenChange(false);
  };
  const handleDelete = async () => {
    if (entry && (await remove('entries', entry.id, t('time.deleted')))) onOpenChange(false);
  };

  return (
    <SideForm
      open={open}
      onOpenChange={onOpenChange}
      title={t(entry ? 'time.edit' : 'time.addByHand')}
      isBusy={isBusy}
      isIncomplete={!projectId || minutes < 1 || minutes > 1440}
      onSave={() => void handleSave()}
      aside={
        <Conditional.If condition={!!entry}>
          <button type="button" disabled={isBusy} onClick={() => void handleDelete()} className={cn(TEXT_BUTTON, 'text-danger!')}>
            {t('delete')}
          </button>
        </Conditional.If>
      }
    >
      <ChoiceField
        label={t('time.project')}
        value={projectId}
        onChange={setProjectId}
        options={book.projects.map((project) => ({ value: project.id, label: project.name }))}
      />
      <TextField label={t('time.note')} value={note} maxLength={200} onChange={setNote} />
      <div className="grid grid-cols-2 gap-6">
        <DayField label={t('time.day')} value={workedOn} onChange={setWorkedOn} />
        <TextField label={t('time.howLong')} hint={t('time.howLongHint')} dir="ltr" value={time} maxLength={8} onChange={setTime} />
      </div>
    </SideForm>
  );
};

type ProjectFormProps = { project?: Project; open: boolean; onOpenChange: (open: boolean) => void };

export const ProjectForm: FC<ProjectFormProps> = ({ project, open, onOpenChange }) => {
  const { t } = useAppTranslation('books');
  const { t: tInvoices } = useAppTranslation('invoices');
  const { book } = useBook();
  const { isBusy, save, remove } = useBookActions();
  const [name, setName] = useState(project?.name ?? '');
  const [clientId, setClientId] = useState(project?.clientId ?? '');
  const [rate, setRate] = useState(project ? String(project.rate) : '');
  const [currency, setCurrency] = useState(project?.currency ?? book.settings.currency);
  const [budget, setBudget] = useState(project?.budgetHours ? String(project.budgetHours) : '');
  const [color, setColor] = useState(project?.color ?? book.projects.length % PROJECT_COLORS.length);
  const [isDone, setIsDone] = useState(project?.isDone ?? false);
  const hasHours = book.entries.some((entry) => entry.projectId === project?.id);

  const handleSave = async () => {
    const row = {
      ...project,
      name: name.trim(),
      clientId: clientId || null,
      rate: Number(rate) || 0,
      currency,
      budgetHours: Number(budget) || null,
      color,
      isDone,
    };
    if (await save('projects', row, t('projects.saved'))) onOpenChange(false);
  };
  const handleDelete = async () => {
    if (project && (await remove('projects', project.id, t('projects.deleted')))) onOpenChange(false);
  };

  return (
    <SideForm
      open={open}
      onOpenChange={onOpenChange}
      title={t(project ? 'projects.editTitle' : 'projects.new')}
      isBusy={isBusy}
      isIncomplete={!name.trim()}
      onSave={() => void handleSave()}
      aside={
        <Conditional.If condition={!!project && !hasHours}>
          <button type="button" disabled={isBusy} onClick={() => void handleDelete()} className={cn(TEXT_BUTTON, 'text-danger!')}>
            {t('delete')}
          </button>
        </Conditional.If>
      }
    >
      <TextField label={t('projects.name')} value={name} maxLength={80} onChange={setName} />
      <ChoiceField
        label={t('projects.client')}
        value={clientId}
        onChange={setClientId}
        options={[{ value: '', label: t('projects.nobody') }, ...book.clients.map((client) => ({ value: client.id, label: client.name }))]}
      />
      <div className="grid grid-cols-2 gap-6">
        <NumberField label={t('projects.rate')} value={rate} onChange={setRate} />
        <ChoiceField
          label={t('currency')}
          value={currency}
          onChange={setCurrency}
          options={CURRENCIES.map((code) => ({ value: code, label: tInvoices(`currency.${code}`) }))}
        />
        <NumberField label={t('projects.budget')} hint={t('projects.budgetHint')} value={budget} onChange={setBudget} />
      </div>
      <fieldset>
        <legend className="type-line text-label mb-3">{t('projects.color')}</legend>
        <div className="flex gap-3">
          {PROJECT_COLORS.map((one, index) => (
            <label
              key={one}
              className="has-focus-visible:ring-brand flex size-9 cursor-pointer items-center justify-center rounded-full has-checked:ring-2 has-focus-visible:ring-2"
            >
              <input
                type="radio"
                name="project-color"
                checked={color === index}
                onChange={() => setColor(index)}
                aria-label={String(index + 1)}
                className="sr-only"
              />
              <span className={cn('size-6 rounded-full', one)} />
            </label>
          ))}
        </div>
      </fieldset>
      <SwitchField label={t('projects.done')} hint={t('projects.doneHint')} checked={isDone} onChange={setIsDone} />
    </SideForm>
  );
};
