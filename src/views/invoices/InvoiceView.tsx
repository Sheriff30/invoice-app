import { type FC, lazy, Suspense, useEffect, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Invoice } from '@app-types';

import { KitLink, useKitNavigate } from '@contexts';
import { useDeleteInvoiceMutation, useMarkAsPaidMutation } from '@hooks/mutations';
import { useAppTranslation, useToast } from '@hooks/shared';

import { ArrowBackIcon } from '@assets/icons';
import { cn } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Printer } from 'lucide-react';

import { DeleteDialog } from './DeleteDialog';
import { InvoicePaper } from './InvoicePaper';
import { PillButton } from './PillButton';
import { StatusBadge } from './StatusBadge';

const InvoiceDrawer = lazy(() => import('./form/InvoiceDrawer'));

export const InvoiceView: FC<{ invoice: Invoice }> = ({ invoice }) => {
  const { t } = useAppTranslation('invoices');
  const { toast } = useToast();
  const navigate = useKitNavigate();
  const markAsPaid = useMarkAsPaidMutation();
  const deleteInvoice = useDeleteInvoiceMutation();
  const [isEditing, setIsEditing] = useState(false);
  const [hasOpenedForm, setHasOpenedForm] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const { id, code, status } = invoice;

  // The browser names a saved PDF after the page.
  useEffect(() => {
    const before = document.title;
    document.title = code;
    return () => {
      document.title = before;
    };
  }, [code]);

  const handleEdit = () => {
    setHasOpenedForm(true);
    setIsEditing(true);
  };

  const handleFailed = () => toast({ title: t('toast.failed'), tone: 'danger' });

  const handlePaid = () =>
    markAsPaid.mutate(id, { onSuccess: () => toast({ title: t('toast.paid', { code }), tone: 'success' }), onError: handleFailed });

  const handleDelete = () =>
    deleteInvoice.mutate(id, {
      onSuccess: () => {
        toast({ title: t('toast.deleted', { code }), tone: 'success' });
        navigate(FULL_ROUTES_PATH.HOME.INDEX);
      },
      onError: handleFailed,
    });

  return (
    <div className="invoice-column invoice-column-view tablet:pt-12.25 tablet:pb-14 desktop:pt-16.25 pt-8.25 pb-36.75 print:w-full print:p-0">
      <div className="type-strong text-fg flex h-3.75 items-center justify-between print:hidden">
        <KitLink
          href={FULL_ROUTES_PATH.HOME.INDEX}
          className="hover:text-nav-icon focus-ring flex items-center gap-5.25 rounded-sm transition-colors"
        >
          <ArrowBackIcon className="text-brand-light rtl:-scale-x-100" />
          {t('view.back')}
        </KitLink>
        <button
          type="button"
          onClick={() => window.print()}
          className="text-label hover:text-brand focus-ring flex cursor-pointer items-center gap-2 rounded-sm transition-colors"
        >
          <Printer aria-hidden className="size-4" />
          {t('view.print')}
        </button>
      </div>

      <div className="bg-surface shadow-panel rounded-panel tablet:mt-7.75 tablet:h-22 tablet:px-8 mt-7.75 flex h-22.75 items-center px-6 print:hidden">
        <div className="tablet:justify-start tablet:gap-5 flex grow items-center justify-between">
          <span className="type-line text-client">{t('status.label')}</span>
          <StatusBadge status={status} />
        </div>
        <div className="bg-surface shadow-popup tablet:static tablet:h-auto tablet:p-0 tablet:shadow-none fixed inset-x-0 bottom-0 z-20 flex h-22.75 items-center justify-end gap-2 px-6">
          <Conditional.If condition={status !== 'paid'}>
            <PillButton look="quiet" onClick={handleEdit}>
              {t('view.edit')}
            </PillButton>
          </Conditional.If>
          <PillButton look="danger" onClick={() => setIsConfirming(true)}>
            {t('view.delete')}
          </PillButton>
          <Conditional.If condition={status === 'pending'}>
            <PillButton disabled={markAsPaid.isPending} onClick={handlePaid} className={cn('tablet:grow-0 grow px-0 tablet:px-6')}>
              {t('view.markPaid')}
            </PillButton>
          </Conditional.If>
        </div>
      </div>

      <div className="tablet:mt-6 mt-4 print:mt-0">
        <InvoicePaper invoice={invoice} />
      </div>

      <DeleteDialog
        code={code}
        open={isConfirming}
        onOpenChange={setIsConfirming}
        isDeleting={deleteInvoice.isPending}
        onConfirm={handleDelete}
      />
      <Conditional.If condition={hasOpenedForm}>
        <Suspense>
          <InvoiceDrawer open={isEditing} onOpenChange={setIsEditing} invoice={invoice} />
        </Suspense>
      </Conditional.If>
    </div>
  );
};
