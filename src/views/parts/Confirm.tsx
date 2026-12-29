import type { FC } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';

import { useAppTranslation } from '@hooks/shared';

import { PillButton } from '../invoices/PillButton';

type ConfirmProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  text: string;
  action: string;
  look?: 'danger' | 'brand';
  isBusy: boolean;
  onConfirm: () => void;
};

/** The design's last question before something that can't be taken back. */
export const Confirm: FC<ConfirmProps> = ({ open, onOpenChange, title, text, action, look = 'danger', isBusy, onConfirm }) => {
  const { t } = useAppTranslation('books');
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 fixed inset-0 z-50" />
        <DialogPrimitive.Content
          role="alertdialog"
          className="bg-surface shadow-panel rounded-panel data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 tablet:p-12 fixed inset-x-6 top-1/2 z-50 mx-auto max-w-120 -translate-y-1/2 p-8 outline-none"
        >
          <DialogPrimitive.Title className="type-panel-title text-fg tablet:mt-0.75">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="type-prose text-fg-muted tablet:mt-3 mt-2">{text}</DialogPrimitive.Description>
          <div className="tablet:mt-3.5 mt-5.5 flex justify-end gap-2">
            <PillButton look="quiet" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </PillButton>
            <PillButton look={look} disabled={isBusy} onClick={onConfirm}>
              {action}
            </PillButton>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
