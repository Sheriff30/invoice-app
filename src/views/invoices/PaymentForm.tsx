import { type FC, useState } from 'react';

import type { Doc, PayMethod } from '@app-types';
import { leftOf, nextDue } from '@books';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { PAY_METHODS } from '@constants';

import { ChoiceField, DayField, NumberField, SideForm, TEXT_BUTTON, TextField, useMoney } from '../parts';

type PaymentFormProps = { doc: Doc; open: boolean; onOpenChange: (open: boolean) => void; amount?: number };

/** Money that came in for an invoice: all of it, or a part. */
export const PaymentForm: FC<PaymentFormProps> = ({ doc, open, onOpenChange, amount }) => {
  const { t } = useAppTranslation('books');
  const { today } = useBook();
  const { money } = useMoney();
  const { isBusy, save } = useBookActions();
  const left = leftOf(doc);
  const [typed, setTyped] = useState((amount ?? nextDue(doc)?.left ?? left).toFixed(2));
  const [paidOn, setPaidOn] = useState(today);
  const [method, setMethod] = useState<PayMethod>('transfer');
  const [reference, setReference] = useState('');
  const sum = Number(typed);

  const handleSave = async () => {
    if (
      await save(
        'payments',
        { documentId: doc.id, amount: sum, paidOn, method, reference: reference.trim() },
        t('pay.saved', { amount: money(sum, doc.currency) }),
      )
    )
      onOpenChange(false);
  };

  return (
    <SideForm
      open={open}
      onOpenChange={onOpenChange}
      title={t('pay.title')}
      hint={t('pay.left', { amount: money(left, doc.currency), code: doc.code })}
      isBusy={isBusy}
      isIncomplete={!(sum > 0) || sum > left}
      onSave={() => void handleSave()}
    >
      <div className="grid grid-cols-2 gap-6">
        <NumberField
          label={t('pay.amount', { currency: doc.currency })}
          value={typed}
          onChange={setTyped}
          hint={sum > left ? t('refused.too_much') : undefined}
        />
        <DayField label={t('pay.day')} value={paidOn} onChange={setPaidOn} />
      </div>
      <button type="button" onClick={() => setTyped(left.toFixed(2))} className={`${TEXT_BUTTON} -mt-3 self-start`}>
        {t('pay.all', { amount: money(left, doc.currency) })}
      </button>
      <ChoiceField
        label={t('pay.how')}
        value={method}
        onChange={setMethod}
        options={PAY_METHODS.map((one) => ({ value: one, label: t(`methods.${one}`) }))}
      />
      <TextField label={t('pay.reference')} value={reference} onChange={setReference} placeholder={t('pay.referenceHint')} />
    </SideForm>
  );
};
