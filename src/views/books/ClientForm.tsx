import { type FC, useState } from 'react';

import type { Client } from '@app-types';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { CURRENCIES, LANGUAGE_NAMES } from '@constants';

import { AreaField, ChoiceField, SideForm, TextField } from '../parts';

type ClientFormProps = { client?: Client; open: boolean; onOpenChange: (open: boolean) => void };
const TEXTS = ['name', 'email', 'phone', 'street', 'city', 'postCode', 'country', 'taxId'] as const;

export const ClientForm: FC<ClientFormProps> = ({ client, open, onOpenChange }) => {
  const { t } = useAppTranslation('books');
  const { t: tInvoices } = useAppTranslation('invoices');
  const { book } = useBook();
  const { isBusy, save } = useBookActions();
  const [draft, setDraft] = useState(() => ({
    name: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    postCode: '',
    country: '',
    taxId: '',
    note: '',
    currency: book.settings.currency,
    language: 'en' as const,
    ...client,
  }));
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft((now) => ({ ...now, [key]: value }));
  const handleSave = async () => {
    const trimmed = Object.fromEntries(TEXTS.map((key) => [key, draft[key].trim()]));
    if (await save('clients', { ...draft, ...trimmed }, t('clients.saved'))) onOpenChange(false);
  };

  return (
    <SideForm
      open={open}
      onOpenChange={onOpenChange}
      title={t(client ? 'clients.edit' : 'clients.new')}
      isBusy={isBusy}
      isIncomplete={!draft.name.trim()}
      onSave={() => void handleSave()}
    >
      <TextField label={tInvoices('form.clientName')} value={draft.name} onChange={(value) => set('name', value)} />
      <div className="tablet:grid-cols-2 grid gap-6">
        <TextField
          label={tInvoices('form.clientEmail')}
          type="email"
          maxLength={254}
          value={draft.email}
          onChange={(value) => set('email', value)}
        />
        <TextField
          label={tInvoices('form.phone')}
          type="tel"
          dir="ltr"
          maxLength={40}
          value={draft.phone}
          onChange={(value) => set('phone', value)}
        />
        <TextField label={tInvoices('form.street')} value={draft.street} onChange={(value) => set('street', value)} />
        <TextField label={tInvoices('form.city')} maxLength={80} value={draft.city} onChange={(value) => set('city', value)} />
        <TextField label={tInvoices('form.postCode')} maxLength={20} value={draft.postCode} onChange={(value) => set('postCode', value)} />
        <TextField label={tInvoices('form.country')} maxLength={80} value={draft.country} onChange={(value) => set('country', value)} />
        <ChoiceField
          label={t('currency')}
          value={draft.currency}
          onChange={(value) => set('currency', value)}
          options={CURRENCIES.map((code) => ({ value: code, label: tInvoices(`currency.${code}`) }))}
        />
        <ChoiceField
          label={t('docLanguage')}
          value={draft.language as 'en' | 'ar'}
          onChange={(value) => set('language', value as 'en')}
          options={(['en', 'ar'] as const).map((code) => ({ value: code, label: LANGUAGE_NAMES[code] }))}
        />
      </div>
      <TextField label={tInvoices('form.taxId')} maxLength={40} value={draft.taxId} onChange={(value) => set('taxId', value)} />
      <AreaField
        label={t('clients.note')}
        hint={t('clients.noteHint')}
        maxLength={2000}
        value={draft.note}
        onChange={(value) => set('note', value)}
      />
    </SideForm>
  );
};
