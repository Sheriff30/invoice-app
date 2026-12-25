import type { ChangeEvent, ComponentProps, FC, ReactNode } from 'react';
import { useId } from 'react';

import { type FieldPath, get, useFormContext } from 'react-hook-form';

import { Conditional } from '@components/utils';

import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';

import type { InvoiceForm, InvoiceFormError } from './invoiceForm';

export const BOX = [
  'type-strong bg-field text-fg border-border h-12 w-full rounded-lg border px-4.75 pt-0.5 outline-none transition-colors',
  'hover:border-brand focus-visible:border-brand data-[state=open]:border-brand aria-invalid:border-danger caret-brand',
].join(' ');

type FieldFrameProps = {
  id: string;
  label: ReactNode;
  error?: InvoiceFormError;
  className?: string;
  labelClassName?: string;
  children: ReactNode;
};

/** The design's field: its label, and what is wrong with it, on one line above the box. */
export const FieldFrame: FC<FieldFrameProps> = ({ id, label, error, className, labelClassName, children }) => {
  const { t } = useAppTranslation('invoices');
  return (
    <div className={cn('flex min-w-0 flex-col gap-2.25', className)}>
      <div className={cn('type-line text-label flex justify-between gap-2', error && 'text-danger', labelClassName)}>
        <label id={`${id}-label`} htmlFor={id} className="truncate">
          {label}
        </label>
        <Conditional.If condition={!!error}>
          <span id={`${id}-error`} className="type-error shrink-0">
            {error && t(`form.errors.${error}` as 'form.errors.empty')}
          </span>
        </Conditional.If>
      </div>
      {children}
    </div>
  );
};

export type TextPath = Exclude<FieldPath<InvoiceForm>, 'terms' | 'items' | 'sender' | 'client' | `items.${number}`>;

type FormFieldProps = Omit<ComponentProps<'input'>, 'name'> & {
  name: TextPath;
  label: string;
  labelClassName?: string;
  /** Rewrites what is typed, e.g. to digits only. */
  clean?: (value: string) => string;
};

export const FormField: FC<FormFieldProps> = ({ name, label, className, labelClassName, clean, maxLength = 120, ...props }) => {
  const id = useId();
  const {
    register,
    formState: { errors },
  } = useFormContext<InvoiceForm>();
  const error = get(errors, name)?.message as InvoiceFormError | undefined;
  const { onChange, ...field } = register(name);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (clean) event.target.value = clean(event.target.value);
    void onChange(event);
  };

  return (
    <FieldFrame id={id} label={label} error={error} className={className} labelClassName={labelClassName}>
      <input
        id={id}
        maxLength={maxLength}
        autoComplete="off"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        {...field}
        {...props}
        onChange={handleChange}
        className={cn(BOX, 'own-direction placeholder:text-fg placeholder:opacity-40')}
      />
    </FieldFrame>
  );
};
