import type { FC } from 'react';

import type { InvoiceStatus } from '@app-types';

import { useAppTranslation } from '@hooks/shared';

import { cn } from '@utils';

const COLOR: Record<InvoiceStatus, string> = { paid: 'text-paid', pending: 'text-pending', draft: 'text-draft' };

export const StatusBadge: FC<{ status: InvoiceStatus; className?: string }> = ({ status, className }) => {
  const { t } = useAppTranslation('invoices');
  return (
    <span
      className={cn(
        'status-chip type-strong rounded-chip flex h-10 w-26 shrink-0 items-center justify-center gap-2 pt-0.5',
        COLOR[status],
        className,
      )}
    >
      <span aria-hidden className="size-2 rounded-full bg-current" />
      {t(`status.${status}`)}
    </span>
  );
};
