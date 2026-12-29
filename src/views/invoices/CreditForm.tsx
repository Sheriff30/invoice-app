import { type FC, useState } from 'react';

import type { Doc } from '@app-types';
import { leftOf } from '@books';

import { useAppTranslation } from '@hooks/shared';

import { NumberField, SideForm, useMoney } from '../parts';
import { useDocActions } from './useDocActions';

/** Takes something off an invoice that has gone out, the way accountants want it: on a paper of its own. */
export const CreditForm: FC<{ doc: Doc; open: boolean; onOpenChange: (open: boolean) => void }> = ({ doc, open, onOpenChange }) => {
  const { t } = useAppTranslation('books');
  const { money } = useMoney();
  const { isBusy, credit } = useDocActions(doc);
  const [typed, setTyped] = useState((leftOf(doc) || doc.total).toFixed(2));
  const amount = Number(typed);
  const handleSave = async () => {
    if (await credit(amount)) onOpenChange(false);
  };
  return (
    <SideForm
      open={open}
      onOpenChange={onOpenChange}
      title={t('credit.title', { code: doc.code })}
      hint={t(leftOf(doc) ? 'credit.hint' : 'credit.refundHint')}
      saveLabel={t('credit.make')}
      isBusy={isBusy}
      isIncomplete={!(amount > 0) || amount > doc.total}
      onSave={() => void handleSave()}
    >
      <NumberField
        label={t('credit.amount', { currency: doc.currency })}
        value={typed}
        onChange={setTyped}
        hint={t('credit.most', { amount: money(doc.total, doc.currency) })}
      />
    </SideForm>
  );
};
