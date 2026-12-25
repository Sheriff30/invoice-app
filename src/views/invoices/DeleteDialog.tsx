import type { FC } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';

import { useAppTranslation } from '@hooks/shared';

import { PillButton } from './PillButton';

type DeleteDialogProps = { code: string; open: boolean; onOpenChange: (open: boolean) => void; isDeleting: boolean; onConfirm: () => void };

export const DeleteDialog: FC<DeleteDialogProps> = ({ code, open, onOpenChange, isDeleting, onConfirm }) => {
  const { t } = useAppTranslation('invoices');

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 fixed inset-0 z-50" />
        <DialogPrimitive.Content
          role="alertdialog"
          className="bg-surface shadow-panel rounded-panel data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 tablet:p-12 tablet:pb-12 fixed inset-x-6 top-1/2 z-50 mx-auto max-w-120 -translate-y-1/2 p-8 outline-none"
        >
          <DialogPrimitive.Title className="type-panel-title text-fg tablet:mt-0.75">{t('delete.title')}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="type-prose text-fg-muted tablet:mt-3 mt-2">
            {t('delete.text', { code })}
          </DialogPrimitive.Description>
          <div className="tablet:mt-3.5 mt-5.5 flex justify-end gap-2">
            <PillButton look="quiet" onClick={() => onOpenChange(false)}>
              {t('delete.cancel')}
            </PillButton>
            <PillButton look="danger" disabled={isDeleting} onClick={onConfirm}>
              {t('delete.confirm')}
            </PillButton>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
