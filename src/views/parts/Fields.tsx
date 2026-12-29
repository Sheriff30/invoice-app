import { type ComponentProps, type FC, type ReactNode, useId, useState } from 'react';

import { Calendar, Popover, Switch } from '@components/ui';
import { Conditional } from '@components/utils';

import { useAppTranslation } from '@hooks/shared';

import { ArrowDownIcon, DateIcon } from '@assets/icons';
import { cn, formatDay, parseDay, toDay, toLatinDigits } from '@utils';

export const BOX = [
  'type-strong bg-field text-fg border-border h-12 w-full min-w-0 rounded-lg border px-4.75 pt-0.5 outline-none transition-colors',
  'hover:border-brand focus-visible:border-brand data-[state=open]:border-brand aria-invalid:border-danger caret-brand disabled:opacity-50',
].join(' ');

type FrameProps = { id: string; label: ReactNode; hint?: ReactNode; className?: string; children: ReactNode };
const Frame: FC<FrameProps> = ({ id, label, hint, className, children }) => (
  <div className={cn('flex min-w-0 flex-col gap-2.25', className)}>
    <label id={`${id}-label`} htmlFor={id} className="type-line text-label truncate">
      {label}
    </label>
    {children}
    <Conditional.If condition={!!hint}>
      <p id={`${id}-hint`} className="type-body text-fg-muted">
        {hint}
      </p>
    </Conditional.If>
  </div>
);

type TextFieldProps = Omit<ComponentProps<'input'>, 'onChange' | 'value'> & {
  label: ReactNode;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
};
export const TextField: FC<TextFieldProps> = ({ label, hint, className, onChange, maxLength = 120, ...props }) => {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} className={className}>
      <input
        id={id}
        autoComplete="off"
        maxLength={maxLength}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(BOX, 'own-direction placeholder:text-fg placeholder:opacity-40')}
        {...props}
      />
    </Frame>
  );
};

type AreaFieldProps = Omit<ComponentProps<'textarea'>, 'onChange' | 'value'> & {
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
};
export const AreaField: FC<AreaFieldProps> = ({ label, hint, className, onChange, rows = 3, ...props }) => {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} className={className}>
      <textarea
        id={id}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        className={cn(BOX, 'own-direction placeholder:text-fg h-auto resize-y py-3 leading-5 placeholder:opacity-40')}
        {...props}
      />
    </Frame>
  );
};

/** Digits in any script, one point, two decimals. */
const cleanNumber = (typed: string, isNegative: boolean) => {
  const latin = toLatinDigits(typed).replaceAll('٫', '.');
  const [whole = '', ...rest] = latin.replaceAll(/[^\d.]/g, '').split('.');
  const sign = isNegative && latin.trim().startsWith('-') ? '-' : '';
  return `${sign}${whole.slice(0, 8)}${rest.length ? `.${rest.join('').slice(0, 2)}` : ''}`;
};
type NumberFieldProps = Omit<TextFieldProps, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  isNegative?: boolean;
};
/** A number, kept as text while it is typed. */
export const NumberField: FC<NumberFieldProps> = ({ onChange, isNegative = false, ...props }) => (
  <TextField inputMode="decimal" dir="ltr" onChange={(value) => onChange(cleanNumber(value, isNegative))} {...props} />
);

type Option<T extends string> = { value: T; label: string };
type ChoiceFieldProps<T extends string> = {
  label: string;
  hint?: ReactNode;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
};
/** The browser's own list, in the design's box: it is the best one there is on a phone. */
export const ChoiceField = <T extends string>({ label, hint, value, options, onChange, className, disabled }: ChoiceFieldProps<T>) => {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} className={className}>
      <span className="relative flex">
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value as T)}
          className={cn(BOX, 'cursor-pointer appearance-none truncate pe-10')}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ArrowDownIcon className="text-brand pointer-events-none absolute end-4 top-1/2 -translate-y-1/2" />
      </span>
    </Frame>
  );
};

type DayFieldProps = {
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (day: string) => void;
  className?: string;
  disabled?: boolean;
};
export const DayField: FC<DayFieldProps> = ({ label, hint, value, onChange, className, disabled }) => {
  const { currentLanguage, isRTL } = useAppTranslation('books');
  const id = useId();
  const [open, setOpen] = useState(false);
  const selected = parseDay(value);
  const handleSelect = (date: Date | undefined) => {
    if (date) onChange(toDay(date));
    setOpen(false);
  };
  return (
    <Frame id={id} label={label} hint={hint} className={className}>
      <Popover open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          id={id}
          type="button"
          disabled={disabled}
          aria-labelledby={`${id}-label ${id}`}
          className={cn(BOX, 'flex cursor-pointer items-center justify-between pe-3.75')}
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
    </Frame>
  );
};

type SwitchFieldProps = { label: string; hint?: string; checked: boolean; onChange: (isOn: boolean) => void; className?: string };
export const SwitchField: FC<SwitchFieldProps> = ({ label, hint, checked, onChange, className }) => (
  <label className={cn('flex cursor-pointer items-center justify-between gap-4', className)}>
    <span className="flex flex-col gap-1">
      <span className="type-strong-tall text-fg">{label}</span>
      <Conditional.If condition={!!hint}>
        <span className="type-body text-fg-muted">{hint}</span>
      </Conditional.If>
    </span>
    <Switch checked={checked} onCheckedChange={onChange} />
  </label>
);
