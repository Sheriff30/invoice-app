import { type FC, useId } from 'react';

import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';

import { lineAmount } from '@books';

import { useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { BinIcon } from '@assets/icons';
import { formatAmount, toLatinDigits } from '@utils';

import { PillButton } from '../PillButton';
import { cleanAmount, type DocForm, emptyItem } from './docForm';
import { FormField } from './FormField';

const QUANTITY_DIGITS = 5;
const PRICE_DIGITS = 8;
const TAX_DIGITS = 3;

const quantityOf = (value: string) => cleanAmount(toLatinDigits(value), QUANTITY_DIGITS);
const priceOf = (value: string) => cleanAmount(toLatinDigits(value), PRICE_DIGITS);
const taxOf = (value: string) => cleanAmount(toLatinDigits(value), TAX_DIGITS);

const HEADING = 'tablet:sr-only';

const ItemTotal: FC<{ index: number }> = ({ index }) => {
  const { control } = useFormContext<DocForm>();
  const { quantity = '', price = '' } = useWatch({ control, name: `items.${index}` }) ?? {};
  return <>{formatAmount(lineAmount({ quantity: Number(quantity) || 0, price: Number(price) || 0 }))}</>;
};

/** What the document is for, line by line. A name from the price list brings its price along. */
export const ItemFields: FC = () => {
  const { t } = useAppTranslation('invoices');
  const { book } = useBook();
  const listId = useId();
  const { control, setValue, getValues } = useFormContext<DocForm>();
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  /** "156" reads "156.00" once they move on, as prices do everywhere else. */
  const handlePriceBlur = (index: number) => {
    const price = getValues(`items.${index}.price`);
    if (price) setValue(`items.${index}.price`, (Number(price) || 0).toFixed(2), { shouldDirty: true });
  };
  const handleNameBlur = (index: number) => {
    const { name, price } = getValues(`items.${index}`);
    const product = book.products.find((one) => one.name.toLowerCase() === name.trim().toLowerCase());
    if (!product || price) return;
    setValue(`items.${index}.price`, product.price.toFixed(2), { shouldDirty: true });
    setValue(`items.${index}.tax`, String(product.tax), { shouldDirty: true });
  };

  return (
    <fieldset className="tablet:mt-8.75 mt-17.25 min-w-0">
      <legend className="type-section text-section float-start w-full">{t('form.items')}</legend>
      <datalist id={listId}>
        {book.products.map((product) => (
          <option key={product.id} value={product.name} />
        ))}
      </datalist>
      <div className="tablet:pt-3.5 clear-both pt-5.5">
        <div aria-hidden className="type-line text-label tablet:grid grid-cols-item-wide mb-3.75 hidden gap-3">
          <span>{t('form.itemName')}</span>
          <span>{t('form.qty')}</span>
          <span>{t('form.price')}</span>
          <span>{t('form.tax')}</span>
          <span>{t('form.total')}</span>
        </div>

        <ul className="tablet:gap-4.5 flex flex-col gap-12.25">
          {fields.map((field, index) => (
            <li key={field.id} className="grid-cols-item tablet:grid-cols-item-wide grid items-end gap-x-3 gap-y-6.25">
              <FormField
                name={`items.${index}.name`}
                label={t('form.itemName')}
                labelClassName={HEADING}
                list={listId}
                maxLength={200}
                className="tablet:col-auto tablet:gap-0 col-span-full gap-3.75"
                onBlur={() => handleNameBlur(index)}
              />
              <FormField
                name={`items.${index}.quantity`}
                label={t('form.qty')}
                labelClassName={HEADING}
                className="tablet:gap-0 [&_.type-error]:sr-only [&_input]:px-1 [&_input]:text-center"
                inputMode="decimal"
                clean={quantityOf}
              />
              <FormField
                name={`items.${index}.price`}
                label={t('form.price')}
                labelClassName={HEADING}
                className="tablet:gap-0 [&_.type-error]:sr-only [&_input]:px-2.5"
                inputMode="decimal"
                placeholder="0.00"
                clean={priceOf}
                onBlur={() => handlePriceBlur(index)}
              />
              <FormField
                name={`items.${index}.tax`}
                label={t('form.tax')}
                labelClassName={HEADING}
                className="tablet:gap-0 [&_.type-error]:sr-only [&_input]:px-1 [&_input]:text-center"
                inputMode="decimal"
                clean={taxOf}
              />
              <div className="flex min-w-0 flex-col gap-2.25">
                <span className="type-line text-label tablet:hidden">{t('form.total')}</span>
                <output className="type-strong text-fg-muted flex h-12 items-center">
                  <bdi className="truncate">
                    <ItemTotal index={index} />
                  </bdi>
                </output>
              </div>
              <button
                type="button"
                aria-label={t('form.removeItem', { number: index + 1 })}
                onClick={() => remove(index)}
                className="hover:text-danger focus-ring text-nav-icon flex h-12 cursor-pointer items-center rounded-sm transition-colors"
              >
                <BinIcon />
              </button>
            </li>
          ))}
        </ul>

        <PillButton
          look="quiet"
          className="tablet:mt-4.5 mt-12 w-full"
          onClick={() => append(emptyItem(book.settings.tax), { focusName: `items.${fields.length}.name` })}
        >
          {t('form.addItem')}
        </PillButton>
      </div>
    </fieldset>
  );
};
