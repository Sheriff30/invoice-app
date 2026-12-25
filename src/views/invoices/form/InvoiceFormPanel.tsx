import { type FC, type UIEvent, useState } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { FormProvider, useForm } from 'react-hook-form';

import { Conditional } from '@components/utils';

import type { Invoice } from '@app-types';

import { useSaveInvoiceMutation } from '@hooks/mutations';
import { useInvoicesQuery } from '@hooks/queries';
import { readNewInvoiceCurrency, useAppTranslation, useToast } from '@hooks/shared';

import { ArrowBackIcon } from '@assets/icons';
import { errorMessage, formResolver } from '@utils';

import { InvoiceCode } from '../InvoiceCode';
import { PillButton } from '../PillButton';
import { emptyInvoiceForm, type InvoiceForm, invoiceFormSchema, toInvoiceDto, toInvoiceForm } from './invoiceForm';
import { InvoiceFields } from './InvoiceFields';

type InvoiceFormPanelProps = { invoice?: Invoice; onClose: () => void };

const FORM_ID = 'invoice-form';
const END_MARGIN = 24;

const isAtEnd = (element: Element) => element.scrollHeight - element.scrollTop - element.clientHeight < END_MARGIN;

export const InvoiceFormPanel: FC<InvoiceFormPanelProps> = ({ invoice, onClose }) => {
  const { t } = useAppTranslation('invoices');
  const { toast } = useToast();
  const { data: invoices } = useInvoicesQuery();
  const save = useSaveInvoiceMutation();
  const [isEnd, setIsEnd] = useState(false);
  const form = useForm<InvoiceForm>({
    defaultValues: invoice ? toInvoiceForm(invoice) : emptyInvoiceForm(invoices?.[0]),
    resolver: formResolver<InvoiceForm>(invoiceFormSchema),
  });
  const { errors } = form.formState;
  const isSent = invoice?.status === 'pending';
  const hasNoItems = !!errors.items && !Array.isArray(errors.items);
  const hasEmptyFields = Object.keys(errors).some((name) => name !== 'items' || !hasNoItems);

  const handleSave = (status: 'draft' | 'pending') => (values: InvoiceForm) =>
    save.mutate(
      { id: invoice?.id, status, invoice: toInvoiceDto(values, invoice?.currency ?? readNewInvoiceCurrency()) },
      {
        onSuccess: ({ code }) => {
          const message = invoice ? 'toast.saved' : 'toast.created';
          toast({ title: t(status === 'draft' ? 'toast.draft' : message, { code }), tone: 'success' });
          onClose();
        },
        onError: (error) =>
          toast({ title: t(errorMessage(error, '').includes('too_many') ? 'toast.tooMany' : 'toast.failed'), tone: 'danger' }),
      },
    );

  return (
    <FormProvider {...form}>
      <div
        ref={(element) => {
          if (element) setIsEnd(isAtEnd(element));
        }}
        onScroll={(event: UIEvent<HTMLDivElement>) => setIsEnd(isAtEnd(event.currentTarget))}
        className="drawer-scroll tablet:px-14 tablet:pt-14.75 desktop:ps-39.75 tablet:pb-2 min-h-0 flex-1 overflow-y-auto px-6 pt-8.25 pb-22"
      >
        <button
          type="button"
          onClick={onClose}
          className="type-strong text-fg focus-ring tablet:hidden mb-6.5 flex cursor-pointer items-center gap-5.25 rounded-sm"
        >
          <ArrowBackIcon className="text-brand-light rtl:-scale-x-100" />
          {t('view.back')}
        </button>
        <DialogPrimitive.Title className="type-panel-title text-fg">
          <Conditional>
            <Conditional.If condition={!!invoice}>
              {t('form.edit')} <InvoiceCode code={invoice?.code ?? ''} className="type-panel-title" />
            </Conditional.If>
            <Conditional.Else>{t('form.new')}</Conditional.Else>
          </Conditional>
        </DialogPrimitive.Title>

        <form id={FORM_ID} noValidate onSubmit={(event) => void form.handleSubmit(handleSave('pending'))(event)}>
          <InvoiceFields isSent={isSent} />
        </form>

        <ul role="alert" className="type-error text-danger mt-8.5 empty:hidden">
          <Conditional.If condition={hasEmptyFields}>
            <li>- {t('form.errors.fields')}</li>
          </Conditional.If>
          <Conditional.If condition={hasNoItems}>
            <li>- {t('form.errors.items')}</li>
          </Conditional.If>
        </ul>
      </div>

      <footer className="bg-actions tablet:bg-drawer tablet:h-27.5 tablet:px-14 desktop:ps-39.75 relative flex h-22.75 shrink-0 items-center gap-2 px-6">
        <div
          aria-hidden
          data-end={isEnd}
          className="drawer-fade tablet:h-35 pointer-events-none absolute inset-x-0 bottom-full h-16 transition-opacity data-[end=true]:opacity-0"
        />
        <Conditional>
          <Conditional.If condition={isSent}>
            <PillButton look="quiet" onClick={onClose} className="ms-auto">
              {t('form.cancel')}
            </PillButton>
            <PillButton type="submit" form={FORM_ID} disabled={save.isPending}>
              {t('form.save')}
            </PillButton>
          </Conditional.If>
          <Conditional.Else>
            <PillButton look="quiet" onClick={onClose} className="tablet:px-6 me-auto px-4.5">
              {t(invoice ? 'form.cancel' : 'form.discard')}
            </PillButton>
            <PillButton
              look="deep"
              disabled={save.isPending}
              onClick={() => handleSave('draft')(form.getValues())}
              className="tablet:px-6 px-3.75"
            >
              {t('form.draft')}
            </PillButton>
            <PillButton type="submit" form={FORM_ID} disabled={save.isPending} className="tablet:px-6 px-3.75">
              {t('form.send')}
            </PillButton>
          </Conditional.Else>
        </Conditional>
      </footer>
    </FormProvider>
  );
};
