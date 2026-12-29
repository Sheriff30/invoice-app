import type { FC } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';

import type { Client, Doc, DocKind } from '@app-types';

import { cn } from '@utils';

import { DocFormPanel } from './DocFormPanel';

export type DocDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: DocKind;
  /** The one being edited; none for a new one. */
  doc?: Doc;
  client?: Client;
};

/** The form, out from behind the bar: a panel on wide screens, the whole page on a phone. */
const DocDrawer: FC<DocDrawerProps> = ({ open, onOpenChange, kind, doc, client }) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 fixed inset-0 z-30" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        // Leaving takes a decision: a stray click or Escape must not lose what was typed.
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className={cn(
          'bg-drawer tablet:rounded-e-drawer tablet:top-20 tablet:w-154 desktop:top-0 desktop:w-179.75 fixed start-0 top-18 bottom-0 z-30 flex w-full flex-col overflow-hidden outline-none',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-start data-[state=closed]:slide-out-to-start',
          'data-[state=open]:duration-spring-long data-[state=closed]:duration-exit motion-reduce:animate-none',
        )}
      >
        <DocFormPanel kind={kind} doc={doc} client={client} onClose={() => onOpenChange(false)} />
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);

export default DocDrawer;
