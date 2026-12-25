import { useParams } from 'react-router';

import { Skeleton } from '@components/ui';
import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useInvoicesQuery } from '@hooks/queries';
import { useAppTranslation } from '@hooks/shared';

import { FULL_ROUTES_PATH } from '@routes';

import { InvoiceNotice } from '@views/invoices/InvoiceNotice';
import { InvoiceView } from '@views/invoices/InvoiceView';

export default function InvoicePage() {
  const { code } = useParams();
  const { t } = useAppTranslation('invoices');
  const { data: invoices, isPending, isError } = useInvoicesQuery();
  const invoice = invoices?.find((candidate) => candidate.code === code);

  if (invoice) return <InvoiceView key={invoice.id} invoice={invoice} />;

  return (
    <div className="invoice-column py-32">
      <Conditional>
        <Conditional.If condition={isPending}>
          <Skeleton className="rounded-panel h-157.75" />
        </Conditional.If>
        <Conditional.Else>
          <InvoiceNotice
            title={t(isError ? 'list.failedTitle' : 'view.missingTitle')}
            hint={t(isError ? 'list.failedHint' : 'view.missingHint')}
          >
            <KitLink href={FULL_ROUTES_PATH.HOME.INDEX} className="type-strong text-brand focus-ring rounded-sm hover:underline">
              {t('view.toList')}
            </KitLink>
          </InvoiceNotice>
        </Conditional.Else>
      </Conditional>
    </div>
  );
}
