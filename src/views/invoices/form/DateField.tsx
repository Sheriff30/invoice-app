import { type FC, useId, useState } from 'react';

import { useController, useFormContext } from 'react-hook-form';

import { Calendar, Popover } from '@components/ui';

import { useAppTranslation } from '@hooks/shared';

import { DateIcon } from '@assets/icons';
import { cn, formatDay, parseDay, toDay } from '@utils';

import { BOX, FieldFrame } from './FormField';
import type { InvoiceForm } from './invoiceForm';

/** The day an invoice was issued. Once the client has it, the day stays. */
export const DateField: FC<{ disabled: boolean }> = ({ disabled }) => {
  const { t, currentLanguage, isRTL } = useAppTranslation('invoices');
  const id = useId();
  const [open, setOpen] = useState(false);
  const { control } = useFormContext<InvoiceForm>();
  const {
    field: { value, onChange, ref },
  } = useController({ control, name: 'createdOn' });
  const selected = parseDay(value);

  const handleSelect = (date: Date | undefined) => {
    if (date) onChange(toDay(date));
    setOpen(false);
  };

  return (
    <FieldFrame id={id} label={t('form.invoiceDate')} className={cn(disabled && 'opacity-50')}>
      <Popover open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          id={id}
          ref={ref}
          type="button"
          disabled={disabled}
          aria-labelledby={`${id}-label ${id}`}
          className={cn(BOX, 'flex cursor-pointer items-center justify-between pe-3.75 disabled:pointer-events-none')}
        >
          {formatDay(value, currentLanguage)}
          <DateIcon className="text-nav-icon" />
        </Popover.Trigger>
        <Popover.Content align="start" sideOffset={8} collisionPadding={16} className="shadow-popup rounded-panel w-60 p-0">
          <Calendar
            mode="single"
            required
            autoFocus
            selected={selected}
            defaultMonth={selected}
            onSelect={handleSelect}
            formatters={{
              formatCaption: (month) =>
                `${new Intl.DateTimeFormat(isRTL ? 'ar-EG' : 'en-US', { month: 'short' }).format(month)} ${month.getFullYear()}`,
            }}
            className="day-picker px-3 pt-4 pb-5.5"
          />
        </Popover.Content>
      </Popover>
    </FieldFrame>
  );
};
