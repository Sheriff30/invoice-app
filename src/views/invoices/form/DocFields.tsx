import { type FC, useState } from 'react';

import { useFormContext, useWatch } from 'react-hook-form';

import { Conditional } from '@components/utils';

import type { Currency, Doc, DocKind, Tongue } from '@app-types';
import { rateOf, sumsOf } from '@books';

import { useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { CURRENCIES, LANGUAGE_NAMES } from '@constants';
import { addDays, formatAmount } from '@utils';

import { ChoiceField, DayField, TEXT_BUTTON } from '@views/parts';
import { AreaField, NumberField } from '@views/parts/Fields';
import { useMoney } from '@views/parts/useMoney';
import { clientFields, type DocForm, splitInto } from './docForm';
import { FormField } from './FormField';
import { ItemFields } from './ItemFields';

const LEGEND = 'type-strong text-brand float-start mb-6 w-full';
const FIELDS = 'clear-both grid grid-cols-2 gap-x-5.75 gap-y-6.25 tablet:grid-cols-3 tablet:gap-x-6';
const WIDE = 'col-span-full';
const TERMS = [0, 7, 14, 30, 60] as const;
const PARTS = [1, 2, 3, 4, 6, 12] as const;
const NOBODY = '';

const AddressFields: FC<{ of: 'sender' | 'client' }> = ({ of }) => {
  const { t } = useAppTranslation('invoices');
  return (
    <>
      <FormField name={`${of}.street`} label={t('form.street')} className={WIDE} />
      <FormField name={`${of}.city`} label={t('form.city')} maxLength={80} />
      <FormField name={`${of}.postCode`} label={t('form.postCode')} maxLength={20} />
      <FormField name={`${of}.country`} label={t('form.country')} maxLength={80} className="tablet:col-auto col-span-2" />
    </>
  );
};

/** Everything a document says, in the order it says it. */
export const DocFields: FC<{ kind: DocKind; doc?: Doc }> = ({ kind, doc }) => {
  const { t } = useAppTranslation('invoices');
  const { t: tBooks } = useAppTranslation('books');
  const { book } = useBook();
  const { money, home } = useMoney();
  const { control, setValue, getValues } = useFormContext<DocForm>();
  const form = useWatch({ control }) as DocForm;
  // Whose it is from is settled once; it is shown whole only when there is something to fill in.
  const [isSenderOpen, setIsSenderOpen] = useState(() => !getValues('sender.name') && !getValues('sender.street'));

  const isSent = !!doc && doc.status !== 'draft';
  const terms = TERMS.find((days) => addDays(form.createdOn, days) === form.dueOn);
  const currency = form.currency as Currency;
  const items = (form.items ?? []).map((item) => ({
    name: item.name ?? '',
    quantity: Number(item.quantity) || 0,
    price: Number(item.price) || 0,
    tax: Number(item.tax) || 0,
  }));
  const sums = sumsOf(items, Number(form.discount) > 0 ? { kind: form.discountKind, value: Number(form.discount) } : null);
  const parts = doc?.instalments?.length === form.parts ? doc.instalments : splitInto(form.parts, form.dueOn);

  const handleClient = (id: string) => {
    const client = book.clients.find((one) => one.id === id);
    setValue('clientId', client?.id ?? null, { shouldDirty: true });
    if (!client) return;
    setValue('client', clientFields(client), { shouldDirty: true, shouldValidate: false });
    setValue('language', client.language);
    if (!doc?.paid) setValue('currency', client.currency);
  };
  const handleDay = (day: string) => {
    setValue('createdOn', day, { shouldDirty: true });
    // The client keeps as many days as they had.
    if (terms !== undefined) setValue('dueOn', addDays(day, terms), { shouldDirty: true });
    else if (form.dueOn < day) setValue('dueOn', day, { shouldDirty: true });
  };

  return (
    <>
      <fieldset className="tablet:mt-11.5 mt-5.5">
        <legend className={LEGEND}>{t('form.billFrom')}</legend>
        <Conditional>
          <Conditional.If condition={isSenderOpen}>
            <div className={FIELDS}>
              <FormField name="sender.name" label={t('form.businessName')} className={WIDE} />
              <AddressFields of="sender" />
            </div>
          </Conditional.If>
          <Conditional.Else>
            <div className="type-body text-fg-muted clear-both flex items-start justify-between gap-4">
              <p>
                <bdi className="type-strong-tall text-fg block">{form.sender?.name}</bdi>
                <bdi>{[form.sender?.street, form.sender?.city, form.sender?.country].filter(Boolean).join(', ')}</bdi>
              </p>
              <button type="button" onClick={() => setIsSenderOpen(true)} className={TEXT_BUTTON}>
                {t('form.change')}
              </button>
            </div>
          </Conditional.Else>
        </Conditional>
      </fieldset>

      <fieldset className="tablet:mt-12.25 mt-10.25">
        <legend className={LEGEND}>{t('form.billTo')}</legend>
        <div className={FIELDS}>
          <Conditional.If condition={book.clients.length > 0}>
            <ChoiceField
              label={t('form.fromBook')}
              value={form.clientId ?? NOBODY}
              onChange={handleClient}
              className={WIDE}
              options={[
                { value: NOBODY, label: t('form.someoneNew') },
                ...book.clients
                  .filter((client) => !client.isArchived || client.id === form.clientId)
                  .map(({ id, name }) => ({ value: id, label: name })),
              ]}
            />
          </Conditional.If>
          <FormField name="client.name" label={t('form.clientName')} className={WIDE} />
          <FormField
            name="client.email"
            label={t('form.clientEmail')}
            type="email"
            maxLength={254}
            placeholder={t('form.emailHint')}
            className="tablet:col-span-2 col-span-full"
          />
          <FormField
            name="client.phone"
            label={t('form.phone')}
            type="tel"
            dir="ltr"
            maxLength={40}
            className="tablet:col-auto col-span-full"
          />
          <AddressFields of="client" />
          <FormField name="client.taxId" label={t('form.taxId')} maxLength={40} className={WIDE} />
        </div>
      </fieldset>

      <div className="tablet:mt-12.25 tablet:grid-cols-2 mt-10.25 grid gap-x-6 gap-y-6.25">
        <DayField label={t('form.invoiceDate')} value={form.createdOn} disabled={isSent} onChange={handleDay} />
        <ChoiceField
          label={t(kind === 'quote' ? 'form.validFor' : 'form.paymentTerms')}
          value={terms === undefined ? 'other' : String(terms)}
          onChange={(days) =>
            setValue('dueOn', days === 'other' ? addDays(form.dueOn, 1) : addDays(form.createdOn, Number(days)), { shouldDirty: true })
          }
          options={[
            ...TERMS.map((days) => ({ value: String(days), label: days ? t('form.terms', { count: days }) : t('form.onReceipt') })),
            { value: 'other', label: t('form.otherDay') },
          ]}
        />
        <Conditional.If condition={terms === undefined}>
          <DayField
            label={t(kind === 'quote' ? 'form.validUntil' : 'form.dueOn')}
            value={form.dueOn}
            onChange={(day) => setValue('dueOn', day < form.createdOn ? form.createdOn : day, { shouldDirty: true })}
          />
        </Conditional.If>
        <FormField
          name="description"
          label={t('form.description')}
          maxLength={200}
          placeholder={t('form.descriptionHint')}
          className={WIDE}
        />
        <ChoiceField
          label={tBooks('currency')}
          value={currency}
          disabled={!!doc?.paid}
          onChange={(next) => setValue('currency', next, { shouldDirty: true })}
          hint={currency === home ? undefined : tBooks('atRate', { rate: rateOf(book.settings, currency), home, currency })}
          options={CURRENCIES.map((code) => ({ value: code, label: t(`currency.${code}`) }))}
        />
        <ChoiceField
          label={tBooks('docLanguage')}
          value={form.language}
          onChange={(next) => setValue('language', next, { shouldDirty: true })}
          options={(['en', 'ar'] satisfies Tongue[]).map((code) => ({ value: code, label: LANGUAGE_NAMES[code] }))}
        />
      </div>

      <ItemFields />

      <div className="tablet:grid-cols-2 mt-10 grid gap-x-6 gap-y-6.25">
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField
            label={t('form.discount')}
            value={form.discount}
            placeholder="0"
            onChange={(value) => setValue('discount', value, { shouldDirty: true })}
          />
          <ChoiceField
            label={t('form.discountKind')}
            value={form.discountKind}
            onChange={(next) => setValue('discountKind', next, { shouldDirty: true })}
            options={[
              { value: 'percent', label: '%' },
              { value: 'amount', label: currency },
            ]}
          />
        </div>
        <Conditional.If condition={kind === 'invoice'}>
          <ChoiceField
            label={t('form.parts')}
            value={String(form.parts)}
            onChange={(count) => setValue('parts', Number(count), { shouldDirty: true })}
            options={PARTS.map((count) => ({ value: String(count), label: count === 1 ? t('form.oneGo') : t('form.inParts', { count }) }))}
          />
        </Conditional.If>
        <Conditional.If condition={kind === 'invoice' && !!parts}>
          <ol className="type-body text-fg-muted col-span-full flex flex-col gap-2">
            {parts?.map(({ on, share }) => (
              <li key={on} className="flex justify-between gap-4">
                <PartDay on={on} />
                <span className="text-fg font-bold">{money((sums.total * share) / 100, currency)}</span>
              </li>
            ))}
          </ol>
        </Conditional.If>
        <AreaField
          label={t('form.notes')}
          value={form.notes}
          maxLength={2000}
          className="col-span-full"
          onChange={(value) => setValue('notes', value, { shouldDirty: true })}
        />
      </div>

      <dl className="border-border type-body text-fg-muted mt-8 flex flex-col gap-3 border-t pt-6">
        <SumRow label={t('sums.sub')} value={sums.sub} isShown={!!sums.off || !!sums.tax} />
        <SumRow label={t('sums.off')} value={-sums.off} isShown={!!sums.off} />
        <SumRow label={t('sums.tax')} value={sums.tax} isShown={!!sums.tax} />
        <div className="flex items-baseline justify-between gap-4">
          <dt>{t('form.total')}</dt>
          <dd className="type-heading text-fg">{money(sums.total, currency)}</dd>
        </div>
      </dl>
    </>
  );
};

const PartDay: FC<{ on: string }> = ({ on }) => {
  const { currentLanguage } = useAppTranslation('books');
  const [year, month, day] = on.split('-').map(Number);
  return (
    <span>
      {new Intl.DateTimeFormat(currentLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(year, month - 1, day))}
    </span>
  );
};

const SumRow: FC<{ label: string; value: number; isShown: boolean }> = ({ label, value, isShown }) => (
  <Conditional.If condition={isShown}>
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd dir="ltr">{formatAmount(value)}</dd>
    </div>
  </Conditional.If>
);
