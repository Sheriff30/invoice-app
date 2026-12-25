import { type FC, useId } from 'react';

import { useController, useFormContext } from 'react-hook-form';

import { Select } from '@components/ui';

import { useAppTranslation } from '@hooks/shared';

import { ArrowDownIcon } from '@assets/icons';
import { PAYMENT_TERMS } from '@constants';
import { cn } from '@utils';

import { BOX, FieldFrame } from './FormField';
import type { InvoiceForm } from './invoiceForm';

export const TermsField: FC = () => {
  const { t } = useAppTranslation('invoices');
  const id = useId();
  const { control } = useFormContext<InvoiceForm>();
  const {
    field: { value, onChange, ref },
  } = useController({ control, name: 'terms' });

  return (
    <FieldFrame id={id} label={t('form.paymentTerms')}>
      <Select value={String(value)} onValueChange={(days) => onChange(Number(days))}>
        <Select.Trigger
          id={id}
          ref={ref}
          aria-labelledby={`${id}-label ${id}`}
          className={cn(BOX, 'flex h-12! items-center justify-between pe-3.25')}
        >
          <Select.Value />
          <Select.Icon>
            <ArrowDownIcon className="text-brand transition-transform group-data-[state=open]/select-trigger:rotate-180" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Content sideOffset={4} className="shadow-popup rounded-panel p-0">
          {PAYMENT_TERMS.map((days) => (
            <Select.Item
              key={days}
              value={String(days)}
              className="type-strong text-fg data-highlighted:text-brand plain-choice border-border-subtle h-12! rounded-none border-b px-6 last:border-b-0 data-highlighted:bg-transparent"
            >
              <Select.Text>{t('form.terms', { count: days })}</Select.Text>
            </Select.Item>
          ))}
        </Select.Content>
      </Select>
    </FieldFrame>
  );
};
