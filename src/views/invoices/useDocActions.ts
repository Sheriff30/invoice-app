import type { Doc, DocForSave } from '@app-types';
import { daysLate, dueStep, leftOf, round2, sumsOf } from '@books';

import { useBook, useKitNavigate } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation } from '@hooks/shared';

import { FULL_ROUTES_PATH } from '@routes';

import { copyOf } from './docDefaults';

const A_MONTH = 30;

/** One line, tax and all, that comes to this much. */
function creditOf(doc: Doc, amount: number, name: string): DocForSave['items'] {
  const tax = doc.items.reduce((most, item) => Math.max(most, item.tax), 0);
  let price = round2(amount / (1 + tax / 100));
  // A penny either way in the tax mustn't credit more than is owed.
  while (sumsOf([{ name, quantity: 1, price, tax }], null).total > amount) price = round2(price - 0.01);
  return [{ name, quantity: 1, price, tax }];
}

/** Everything that can be done with one document. */
export const useDocActions = (doc: Doc) => {
  const { t } = useAppTranslation('invoices');
  const { t: tBooks } = useAppTranslation('books');
  const { book, today } = useBook();
  const navigate = useKitNavigate();
  const actions = useBookActions();
  const { code } = doc;
  const go = (made: Doc | undefined) => made && navigate(`${FULL_ROUTES_PATH.INVOICES.VIEW}/${made.code}`);

  const left = leftOf(doc);
  const months = Math.floor(daysLate(doc, today) / A_MONTH);
  const lateFee = round2((left * book.settings.lateFee * months) / 100);

  return {
    ...actions,
    lateFee,
    markSent: () => actions.save('documents', { ...doc, status: 'sent' }, t('toast.sent', { code })),
    markPaid: () =>
      actions.save('payments', { documentId: doc.id, amount: left, paidOn: today, method: 'transfer' }, t('toast.paid', { code })),
    void: () => actions.save('documents', { ...doc, status: 'void' }, t('toast.voided', { code })),
    duplicate: async () => go(await actions.save('documents', copyOf(doc, today), t('toast.copied', { code }))),
    toInvoice: async () =>
      go(await actions.save('documents', copyOf(doc, today, { kind: 'invoice', sourceId: doc.id }), t('toast.fromQuote', { code }))),
    addLateFee: () =>
      actions.save(
        'documents',
        {
          ...doc,
          items: [
            ...doc.items,
            { name: tBooks('lateFee', { percent: book.settings.lateFee, count: months }), quantity: 1, price: lateFee, tax: 0 },
          ],
        },
        t('toast.saved', { code }),
      ),
    repeat: async () => {
      const { client, sender, description, currency, rate, items, discount, notes, language, clientId } = doc;
      const terms = Math.round((Date.parse(doc.dueOn) - Date.parse(doc.createdOn)) / 86_400_000);
      const anchor = Number(today.slice(8));
      const made = await actions.save('schedules', {
        clientId,
        template: { client, sender, description, currency, rate, items, discount, notes, language, terms },
        every: 'month',
        anchor,
        nextOn: dueStep(today, { every: 'month', anchor }),
      });
      if (made) navigate(`${FULL_ROUTES_PATH.BOOKS.REPEAT}?open=${made.id}`);
    },
    credit: async (amount: number) => {
      const made = await actions.run(
        async (store) => {
          const credit = await store.save('documents', {
            ...copyOf(doc, today, { kind: 'credit', sourceId: doc.id, description: tBooks('creditFor', { code }), discount: null }),
            dueOn: today,
            items: amount === doc.total ? doc.items : creditOf(doc, amount, tBooks('creditFor', { code })),
            ...(amount === doc.total && { discount: doc.discount }),
            status: 'sent',
          });
          // It pays for what is still owed; a credit for money already in is a refund to make.
          const settles = Math.min(credit.total, left);
          if (settles > 0)
            await store.save('payments', {
              documentId: doc.id,
              amount: settles,
              paidOn: today,
              method: 'credit',
              reference: credit.code,
              creditId: credit.id,
            });
          return credit;
        },
        t('toast.credited', { code }),
      );
      return !!made;
    },
  };
};
