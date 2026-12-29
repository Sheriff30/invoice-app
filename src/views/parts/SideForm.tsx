import type { FC, FormEvent, ReactNode } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';

import { Conditional } from '@components/utils';

import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';

import { PillButton } from '../invoices/PillButton';

type SideFormProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  hint?: ReactNode;
  saveLabel?: string;
  isBusy?: boolean;
  /** Not everything that is needed is there yet. */
  isIncomplete?: boolean;
  /** To the other side of the footer: usually, a way to delete. */
  aside?: ReactNode;
  onSave: () => void;
  children: ReactNode;
};

/** The design's drawer, for everything smaller than an invoice. */
export const SideForm: FC<SideFormProps> = ({
  open,
  onOpenChange,
  title,
  hint,
  saveLabel,
  isBusy,
  isIncomplete,
  aside,
  onSave,
  children,
}) => {
  const { t } = useAppTranslation('books');
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // A portal's events still climb to the form it was opened from.
    event.stopPropagation();
    if (!isBusy && !isIncomplete) onSave();
  };
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 fixed inset-0 z-30" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          className={cn(
            'bg-drawer tablet:rounded-e-drawer tablet:top-20 tablet:w-130 desktop:top-0 desktop:w-150 fixed start-0 top-18 bottom-0 z-30 flex w-full flex-col overflow-hidden outline-none',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-start data-[state=closed]:slide-out-to-start',
            'data-[state=open]:duration-spring-long data-[state=closed]:duration-exit motion-reduce:animate-none',
          )}
        >
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="drawer-scroll tablet:px-10 tablet:pt-12 desktop:ps-36 min-h-0 flex-1 overflow-y-auto px-6 pt-8 pb-10">
              <DialogPrimitive.Title className="type-panel-title text-fg">{title}</DialogPrimitive.Title>
              <Conditional.If condition={!!hint}>
                <p className="type-prose text-fg-muted mt-2">{hint}</p>
              </Conditional.If>
              <div className="mt-8 flex flex-col gap-6">{children}</div>
            </div>
            <footer className="bg-actions tablet:bg-drawer tablet:px-10 desktop:ps-36 border-border flex h-22.75 shrink-0 items-center justify-end gap-2 border-t px-6">
              <div className="me-auto flex">{aside}</div>
              <PillButton look="quiet" onClick={() => onOpenChange(false)}>
                {t('cancel')}
              </PillButton>
              <PillButton type="submit" disabled={isBusy || isIncomplete}>
                {saveLabel ?? t('save')}
              </PillButton>
            </footer>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
