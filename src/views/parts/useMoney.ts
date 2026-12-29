import type { Currency } from '@app-types';
import { useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';
import { formatPrice } from '@utils';

/** Writes amounts as this language does: in a document's own currency, or in the home one. */
export const useMoney = () => {
  const { currentLanguage } = useAppTranslation('books');
  const { currency: home } = useBook().book.settings;
  return {
    money: (amount: number, currency: Currency = home) => formatPrice(amount, currency, currentLanguage),
    home,
  };
};
