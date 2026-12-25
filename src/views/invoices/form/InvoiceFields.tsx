import type { FC } from 'react';

import { useAppTranslation } from '@hooks/shared';

import { DateField } from './DateField';
import { FormField } from './FormField';
import { ItemFields } from './ItemFields';
import { TermsField } from './TermsField';

const LEGEND = 'type-strong text-brand float-start mb-6 w-full';
const FIELDS = 'clear-both grid grid-cols-2 gap-x-5.75 gap-y-6.25 tablet:grid-cols-3 tablet:gap-x-6';
const WIDE = 'col-span-full';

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

/** Everything an invoice says, in the order it says it. */
export const InvoiceFields: FC<{ isSent: boolean }> = ({ isSent }) => {
  const { t } = useAppTranslation('invoices');

  return (
    <>
      <fieldset className="tablet:mt-11.5 mt-5.5">
        <legend className={LEGEND}>{t('form.billFrom')}</legend>
        <div className={FIELDS}>
          <AddressFields of="sender" />
        </div>
      </fieldset>

      <fieldset className="tablet:mt-12.25 mt-10.25">
        <legend className={LEGEND}>{t('form.billTo')}</legend>
        <div className={FIELDS}>
          <FormField name="client.name" label={t('form.clientName')} className={WIDE} />
          <FormField
            name="client.email"
            label={t('form.clientEmail')}
            type="email"
            maxLength={254}
            placeholder={t('form.emailHint')}
            className={WIDE}
          />
          <AddressFields of="client" />
        </div>
      </fieldset>

      <div className="tablet:mt-12.25 tablet:grid-cols-2 mt-10.25 grid gap-x-6 gap-y-6.25">
        <DateField disabled={isSent} />
        <TermsField />
        <FormField
          name="description"
          label={t('form.description')}
          maxLength={200}
          placeholder={t('form.descriptionHint')}
          className={WIDE}
        />
      </div>

      <ItemFields />
    </>
  );
};
