import { type FC, type UIEvent, useState } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { FormProvider, useForm } from 'react-hook-form';

import { Conditional } from '@components/utils';

import type { Client, Doc, DocKind } from '@app-types';

import { useBook, useKitNavigate } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation, useToast } from '@hooks/shared';

import { ArrowBackIcon } from '@assets/icons';
import { formResolver } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { InvoiceCode } from '../InvoiceCode';
import { PillButton } from '../PillButton';
import { DocFields } from './DocFields';
import { type DocForm, docFormSchema, emptyDocForm, toDocDto, toDocForm } from './docForm';

type DocFormPanelProps = { kind: DocKind; doc?: Doc; client?: Client; onClose: () => void };

const FORM_ID = 'invoice-form';
const END_MARGIN = 24;

const isAtEnd = (element: Element) => element.scrollHeight - element.scrollTop - element.clientHeight < END_MARGIN;

export const DocFormPanel: FC<DocFormPanelProps> = ({ kind, doc, client, onClose }) => {
  const { t } = useAppTranslation('invoices');
  const { toast } = useToast();
  const { book, today } = useBook();
  const navigate = useKitNavigate();
  const { isBusy, run } = useBookActions();
  const [isEnd, setIsEnd] = useState(false);
  const form = useForm<DocForm>({
    defaultValues: doc ? toDocForm(doc) : emptyDocForm(book, today, kind, client),
    resolver: formResolver<DocForm>(docFormSchema),
  });
  const { errors } = form.formState;
  const isSent = !!doc && doc.status !== 'draft';
  const hasNoItems = !!errors.items && !Array.isArray(errors.items);
  const hasEmptyFields = Object.keys(errors).some((name) => name !== 'items' || !hasNoItems);

  const handleSave = (status: 'draft' | 'sent') => async (values: DocForm) => {
    const dto = toDocDto(values, book.settings, doc);
    const message = doc ? 'toast.saved' : 'toast.created';
    const saved = await run(async (store) => {
      let { clientId } = dto;
      // Someone who isn't in the book goes in, so they needn't be typed again.
      const name = dto.client.name ?? '';
      if (!clientId && name) {
        const known = book.clients.find((one) => one.name.toLowerCase() === name.toLowerCase());
        const { bank: _, ...details } = dto.client;
        clientId = (known ?? (await store.save('clients', { ...details, name, currency: dto.currency, language: dto.language }))).id;
      }
      return store.save('documents', { ...doc, ...dto, clientId, kind, status });
    });
    if (!saved) return;
    toast({ title: t(status === 'draft' ? 'toast.draft' : message, { code: saved.value.code }), tone: 'success' });
    onClose();
    if (!doc) navigate(`${FULL_ROUTES_PATH.INVOICES.VIEW}/${saved.value.code}`);
  };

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
            <Conditional.If condition={!!doc}>
              {t('form.edit')} <InvoiceCode code={doc?.code ?? ''} className="type-panel-title" />
            </Conditional.If>
            <Conditional.Else>{t(kind === 'quote' ? 'form.newQuote' : 'form.new')}</Conditional.Else>
          </Conditional>
        </DialogPrimitive.Title>

        <form id={FORM_ID} noValidate onSubmit={(event) => void form.handleSubmit(handleSave('sent'))(event)}>
          <DocFields kind={kind} doc={doc} />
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
            <PillButton type="submit" form={FORM_ID} disabled={isBusy}>
              {t('form.save')}
            </PillButton>
          </Conditional.If>
          <Conditional.Else>
            <PillButton look="quiet" onClick={onClose} className="tablet:px-6 me-auto px-4.5">
              {t(doc ? 'form.cancel' : 'form.discard')}
            </PillButton>
            <PillButton
              look="deep"
              disabled={isBusy}
              onClick={() => void handleSave('draft')(form.getValues())}
              className="tablet:px-6 px-3.75"
            >
              {t('form.draft')}
            </PillButton>
            <PillButton type="submit" form={FORM_ID} disabled={isBusy} className="tablet:px-6 px-3.75">
              {t('form.send')}
            </PillButton>
          </Conditional.Else>
        </Conditional>
      </footer>
    </FormProvider>
  );
};
