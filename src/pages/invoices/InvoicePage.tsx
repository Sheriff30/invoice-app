import { useParams } from 'react-router';

import { KitLink, useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { FULL_ROUTES_PATH } from '@routes';

import { DocView } from '@views/invoices/DocView';
import { InvoiceNotice } from '@views/invoices/InvoiceNotice';

export default function InvoicePage() {
  const { code } = useParams();
  const { t } = useAppTranslation('invoices');
  const { book } = useBook();
  const doc = book.documents.find((candidate) => candidate.code === code);

  if (doc) return <DocView key={doc.id} doc={doc} />;

  return (
    <div className="invoice-column py-32">
      <InvoiceNotice title={t('view.missingTitle')} hint={t('view.missingHint')}>
        <KitLink href={FULL_ROUTES_PATH.HOME.INDEX} className="type-strong text-brand focus-ring rounded-sm hover:underline">
          {t('view.toList')}
        </KitLink>
      </InvoiceNotice>
    </div>
  );
}
