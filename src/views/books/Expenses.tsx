import { type FC, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Expense, ExpenseCategory } from '@app-types';
import { addUp, atHome, CATEGORIES, lastMonths, monthOf, rateOf } from '@books';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { CURRENCIES } from '@constants';
import { cn, formatDay, formatPrice } from '@utils';

import { Building2, Cpu, Landmark, Megaphone, MoreHorizontal, Pencil, Plane, SquareStack, UsersRound } from 'lucide-react';

import { PillButton } from '../invoices/PillButton';
import {
  ChoiceField,
  DayField,
  ICON_BUTTON,
  Nothing,
  NumberField,
  Page,
  Panel,
  SideForm,
  SwitchField,
  TEXT_BUTTON,
  TextField,
  useMoney,
} from '../parts';

const ICON: Record<ExpenseCategory, typeof Cpu> = {
  software: SquareStack,
  equipment: Cpu,
  travel: Plane,
  office: Building2,
  people: UsersRound,
  marketing: Megaphone,
  fees: Landmark,
  other: MoreHorizontal,
};
const MONTHS = 12;

/** What the business spends, month by month. */
export const Expenses: FC = () => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book, today } = useBook();
  const { money } = useMoney();
  const months = lastMonths(today, MONTHS).toReversed();
  const [month, setMonth] = useState(months[0]);
  const [editing, setEditing] = useState<{ expense?: Expense } | null>(null);

  const shown = book.expenses.filter((expense) => monthOf(expense.spentOn) === month);
  const total = addUp(shown.map((expense) => atHome(expense.amount, expense)));
  const sums = CATEGORIES.map((category) => ({
    category,
    amount: addUp(shown.filter((expense) => expense.category === category).map((expense) => atHome(expense.amount, expense))),
  }))
    .filter(({ amount }) => amount > 0)
    .toSorted((a, b) => b.amount - a.amount);
  const nameOf = (one: string) =>
    new Intl.DateTimeFormat(currentLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' }).format(
      new Date(`${one}-15T12:00`),
    );

  return (
    <Page
      title={tNav('expenses')}
      hint={t('expenses.spent', { amount: money(total), month: nameOf(month) })}
      actions={
        <>
          <select
            aria-label={t('expenses.month')}
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="type-strong text-fg focus-ring h-12 cursor-pointer rounded-full bg-transparent px-3"
          >
            {months.map((one) => (
              <option key={one} value={one}>
                {nameOf(one)}
              </option>
            ))}
          </select>
          <PillButton onClick={() => setEditing({})}>{t('expenses.new')}</PillButton>
        </>
      }
    >
      <Conditional.If condition={sums.length > 0}>
        <Panel title={t('expenses.where')}>
          <dl className="flex flex-col gap-3.5">
            {sums.map(({ category, amount }) => (
              <div key={category} className="type-body text-fg-muted grid grid-cols-[7rem_1fr_auto] items-center gap-4">
                <dt>{t(`categories.${category}`)}</dt>
                <span aria-hidden className="bg-box h-2 overflow-hidden rounded-full">
                  <span className="bg-brand block h-full rounded-full" style={{ width: `${(amount / sums[0].amount) * 100}%` }} />
                </span>
                <dd className="text-fg font-bold">{money(amount)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </Conditional.If>

      <Conditional.If condition={shown.length > 0}>
        <ul className="bg-surface shadow-panel rounded-panel tablet:px-6 px-4 py-2">
          {shown.map((expense) => {
            const Icon = ICON[expense.category];
            const client = book.clients.find((one) => one.id === expense.clientId);
            return (
              <li key={expense.id} className="border-border-subtle flex min-h-17 items-center gap-4 border-b py-3 last:border-0">
                <span aria-hidden className="bg-quiet text-quiet-fg flex size-10 shrink-0 items-center justify-center rounded-full">
                  <Icon className="size-4.5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 grow">
                  <p className="type-strong-tall text-fg wrap-break-word">
                    <bdi>{expense.vendor}</bdi>
                  </p>
                  <p className="type-body text-fg-muted wrap-break-word">
                    {formatDay(expense.spentOn, currentLanguage)} <bdi>{expense.note}</bdi>
                    <Conditional.If condition={expense.isBillable}>
                      <span className={cn('ms-2 font-bold', expense.documentId ? 'text-good' : 'text-wait')}>
                        {t(expense.documentId ? 'expenses.billed' : 'expenses.toBill', { name: client?.name ?? '' })}
                      </span>
                    </Conditional.If>
                  </p>
                </div>
                <span className="type-strong text-fg whitespace-nowrap">
                  {formatPrice(expense.amount, expense.currency, currentLanguage)}
                </span>
                <button
                  type="button"
                  aria-label={t('expenses.edit', { name: expense.vendor })}
                  onClick={() => setEditing({ expense })}
                  className={ICON_BUTTON}
                >
                  <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
                </button>
              </li>
            );
          })}
        </ul>
      </Conditional.If>
      <Conditional.If condition={!shown.length}>
        <Nothing>{t('expenses.none')}</Nothing>
      </Conditional.If>

      <Conditional.If condition={!!editing}>
        <ExpenseForm expense={editing?.expense} open onOpenChange={() => setEditing(null)} />
      </Conditional.If>
    </Page>
  );
};

const ExpenseForm: FC<{ expense?: Expense; open: boolean; onOpenChange: (open: boolean) => void }> = ({ expense, open, onOpenChange }) => {
  const { t } = useAppTranslation('books');
  const { t: tInvoices } = useAppTranslation('invoices');
  const { book, today } = useBook();
  const { isBusy, save, remove } = useBookActions();
  const [draft, setDraft] = useState({
    vendor: expense?.vendor ?? '',
    amount: expense ? expense.amount.toFixed(2) : '',
    tax: expense?.tax ? expense.tax.toFixed(2) : '',
    spentOn: expense?.spentOn ?? today,
    category: expense?.category ?? ('other' as ExpenseCategory),
    currency: expense?.currency ?? book.settings.currency,
    note: expense?.note ?? '',
    clientId: expense?.clientId ?? '',
    isBillable: expense?.isBillable ?? false,
  });
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft((now) => ({ ...now, [key]: value }));
  const amount = Number(draft.amount);
  const tax = Number(draft.tax) || 0;

  // The same shop is usually the same kind of thing.
  const handleVendor = (vendor: string) => {
    const before = expense ? undefined : book.expenses.find((one) => one.vendor.toLowerCase() === vendor.trim().toLowerCase());
    setDraft((now) => ({ ...now, vendor, ...(before && { category: before.category }) }));
  };
  const handleSave = async () => {
    const { clientId, ...rest } = draft;
    const row = {
      ...expense,
      ...rest,
      vendor: draft.vendor.trim(),
      amount,
      tax,
      clientId: clientId || null,
      isBillable: draft.isBillable && !!clientId,
      rate: expense?.currency === draft.currency ? expense.rate : rateOf(book.settings, draft.currency),
    };
    if (await save('expenses', row, t('expenses.saved'))) onOpenChange(false);
  };
  const handleDelete = async () => {
    if (expense && (await remove('expenses', expense.id, t('expenses.deleted')))) onOpenChange(false);
  };

  return (
    <SideForm
      open={open}
      onOpenChange={onOpenChange}
      title={t(expense ? 'expenses.editTitle' : 'expenses.new')}
      isBusy={isBusy}
      isIncomplete={!draft.vendor.trim() || !(amount > 0) || tax > amount}
      onSave={() => void handleSave()}
      aside={
        <Conditional.If condition={!!expense}>
          <button type="button" disabled={isBusy} onClick={() => void handleDelete()} className={cn(TEXT_BUTTON, 'text-danger!')}>
            {t('delete')}
          </button>
        </Conditional.If>
      }
    >
      <TextField label={t('expenses.vendor')} value={draft.vendor} onChange={handleVendor} />
      <div className="grid grid-cols-2 gap-6">
        <NumberField label={t('expenses.amount')} value={draft.amount} placeholder="0.00" onChange={(value) => set('amount', value)} />
        <ChoiceField
          label={t('currency')}
          value={draft.currency}
          onChange={(value) => set('currency', value)}
          options={CURRENCIES.map((code) => ({ value: code, label: tInvoices(`currency.${code}`) }))}
        />
        <NumberField
          label={t('expenses.tax')}
          hint={t('expenses.taxHint')}
          value={draft.tax}
          placeholder="0.00"
          onChange={(value) => set('tax', value)}
        />
        <DayField label={t('expenses.day')} value={draft.spentOn} onChange={(value) => set('spentOn', value)} />
      </div>
      <ChoiceField
        label={t('expenses.category')}
        value={draft.category}
        onChange={(value) => set('category', value)}
        options={CATEGORIES.map((one) => ({ value: one, label: t(`categories.${one}`) }))}
      />
      <TextField label={t('expenses.note')} maxLength={300} value={draft.note} onChange={(value) => set('note', value)} />
      <ChoiceField
        label={t('expenses.for')}
        value={draft.clientId}
        onChange={(value) => set('clientId', value)}
        options={[{ value: '', label: t('projects.nobody') }, ...book.clients.map((client) => ({ value: client.id, label: client.name }))]}
      />
      <Conditional.If condition={!!draft.clientId}>
        <SwitchField
          label={t('expenses.billable')}
          hint={t('expenses.billableHint')}
          checked={draft.isBillable}
          onChange={(value) => set('isBillable', value)}
        />
      </Conditional.If>
    </SideForm>
  );
};
