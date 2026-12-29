import { type ChangeEvent, type FC, useRef, useState } from 'react';

import { Conditional } from '@components/utils';

import type { Currency, Paper, Party, Product, Settings as SettingsRow } from '@app-types';
import { rateOf } from '@books';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation, useToast } from '@hooks/shared';

import { CURRENCIES, PAPER_COLORS } from '@constants';
import { cn, formatPrice } from '@utils';

import { Pencil } from 'lucide-react';

import { DocPaper } from '../invoices/DocPaper';
import { PillButton } from '../invoices/PillButton';
import { AreaField, ChoiceField, ICON_BUTTON, Nothing, NumberField, Page, Panel, SideForm, TEXT_BUTTON, TextField } from '../parts';
import { download } from './download';
import { prepareLogo } from './prepareLogo';

const PAPERS: Paper[] = ['classic', 'band', 'ledger'];
const PARTY = ['name', 'email', 'phone', 'street', 'city', 'postCode', 'country', 'taxId'] as const satisfies (keyof Party)[];

/** The business itself: who it is, how its paper looks, and what a new invoice starts from. */
export const Settings: FC = () => {
  const { t } = useAppTranslation('books');
  const { t: tInvoices } = useAppTranslation('invoices');
  const { t: tNav } = useAppTranslation('nav');
  const { book } = useBook();
  const { toast } = useToast();
  const { isBusy, run } = useBookActions();
  const file = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<SettingsRow>(book.settings);
  const [numbers, setNumbers] = useState({
    tax: String(book.settings.tax),
    terms: String(book.settings.terms),
    lateFee: String(book.settings.lateFee),
  });
  const [rates, setRates] = useState<Partial<Record<Currency, string>>>({});
  const set = (next: Partial<SettingsRow>) => setDraft((now) => ({ ...now, ...next }));
  const used = CURRENCIES.filter((code) => code !== draft.currency);
  const sample = book.documents.find((doc) => doc.kind === 'invoice' && doc.status === 'sent');

  const toSave: SettingsRow = {
    ...draft,
    tax: Math.min(100, Number(numbers.tax) || 0),
    terms: Math.min(365, Math.round(Number(numbers.terms) || 0)),
    lateFee: Math.min(30, Number(numbers.lateFee) || 0),
    rates: {
      ...draft.rates,
      ...Object.fromEntries(Object.entries(rates).flatMap(([code, rate]) => (Number(rate) > 0 ? [[code, Number(rate)]] : []))),
    },
  };
  const isChanged = JSON.stringify(toSave) !== JSON.stringify(book.settings);

  const handleSave = () => void run((store) => store.saveSettings(toSave), t('settings.saved'));
  const handleLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const [chosen] = event.target.files ?? [];
    event.target.value = '';
    if (!chosen) return;
    const logo = await prepareLogo(chosen);
    if (logo) set({ logo });
    else toast({ title: t('settings.badLogo'), tone: 'warning' });
  };
  /** The rates of one home currency mean nothing in another. */
  const handleHome = (currency: Currency) => {
    set({ currency, rates: {} });
    setRates({});
  };

  return (
    <Page
      title={tNav('settings')}
      hint={t('settings.hint')}
      actions={
        <PillButton disabled={isBusy || !isChanged} onClick={handleSave}>
          {tInvoices('form.save')}
        </PillButton>
      }
    >
      <div className="desktop:grid-cols-2 grid items-start gap-6">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t('settings.business')} hint={t('settings.businessHint')}>
            <div className="tablet:grid-cols-2 grid gap-6">
              {PARTY.map((key) => (
                <TextField
                  key={key}
                  label={t(`settings.${key}`)}
                  value={draft.sender[key] ?? ''}
                  className={cn((key === 'name' || key === 'street') && 'tablet:col-span-2')}
                  onChange={(value) => set({ sender: { ...draft.sender, [key]: value } })}
                />
              ))}
              <AreaField
                className="tablet:col-span-2"
                label={t('settings.bank')}
                hint={t('settings.bankHint')}
                maxLength={300}
                value={draft.sender.bank ?? ''}
                onChange={(bank) => set({ sender: { ...draft.sender, bank } })}
              />
            </div>
          </Panel>

          <Panel title={t('settings.starts')} hint={t('settings.startsHint')}>
            <div className="tablet:grid-cols-2 grid gap-6">
              <ChoiceField
                label={t('settings.home')}
                value={draft.currency}
                onChange={handleHome}
                options={CURRENCIES.map((code) => ({ value: code, label: tInvoices(`currency.${code}`) }))}
              />
              <ChoiceField
                label={t('settings.numbering')}
                value={draft.numbering}
                onChange={(numbering) => set({ numbering })}
                options={[
                  { value: 'letters', label: t('settings.letters') },
                  { value: 'year', label: t('settings.byYear') },
                ]}
              />
              <NumberField label={t('settings.tax')} value={numbers.tax} onChange={(tax) => setNumbers({ ...numbers, tax })} />
              <NumberField label={t('settings.terms')} value={numbers.terms} onChange={(terms) => setNumbers({ ...numbers, terms })} />
              <NumberField
                label={t('settings.lateFee')}
                hint={t('settings.lateFeeHint')}
                value={numbers.lateFee}
                onChange={(lateFee) => setNumbers({ ...numbers, lateFee })}
              />
            </div>
            <AreaField label={tInvoices('form.notes')} maxLength={2000} value={draft.notes} onChange={(notes) => set({ notes })} />
          </Panel>

          <Panel title={t('settings.rates')} hint={t('settings.ratesHint', { home: draft.currency })}>
            <div className="tablet:grid-cols-3 grid grid-cols-2 gap-6">
              {used.map((code) => (
                <TextField
                  key={code}
                  dir="ltr"
                  inputMode="decimal"
                  label={t('settings.oneOf', { currency: code })}
                  value={rates[code] ?? String(rateOf(draft, code))}
                  maxLength={10}
                  onChange={(value) => setRates({ ...rates, [code]: value.replaceAll(/[^\d.]/g, '') })}
                />
              ))}
            </div>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t('settings.look')}>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => file.current?.click()}
                className="border-border hover:border-brand focus-ring flex h-20 w-44 cursor-pointer items-center justify-center rounded-lg border border-dashed p-3"
              >
                <Conditional>
                  <Conditional.If condition={!!draft.logo}>
                    <img src={draft.logo} alt={t('settings.logo')} className="max-h-full max-w-full object-contain" />
                  </Conditional.If>
                  <Conditional.Else>
                    <span className="type-strong text-brand">{t('settings.addLogo')}</span>
                  </Conditional.Else>
                </Conditional>
              </button>
              <Conditional.If condition={!!draft.logo}>
                <button type="button" onClick={() => set({ logo: '' })} className={TEXT_BUTTON}>
                  {t('settings.removeLogo')}
                </button>
              </Conditional.If>
              <input
                ref={file}
                type="file"
                accept="image/*"
                tabIndex={-1}
                aria-label={t('settings.logo')}
                onChange={(event) => void handleLogo(event)}
                className="hidden"
              />
            </div>
            <fieldset>
              <legend className="type-line text-label mb-3">{t('settings.paper')}</legend>
              <div className="bg-quiet flex rounded-full p-1">
                {PAPERS.map((paper) => (
                  <label
                    key={paper}
                    className={cn(
                      'type-strong has-focus-visible:ring-brand flex h-10 grow cursor-pointer items-center justify-center rounded-full px-3 pt-0.5 transition-colors has-focus-visible:ring-2',
                      draft.paper === paper ? 'bg-brand text-white' : 'text-quiet-fg',
                    )}
                  >
                    <input type="radio" name="paper" checked={draft.paper === paper} onChange={() => set({ paper })} className="sr-only" />
                    {t(`settings.papers.${paper}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="type-line text-label mb-3">{t('settings.color')}</legend>
              <div className="flex flex-wrap items-center gap-3">
                {PAPER_COLORS.map((color) => (
                  <label
                    key={color}
                    className="has-checked:ring-brand has-focus-visible:ring-brand flex size-10 cursor-pointer items-center justify-center rounded-full has-checked:ring-2 has-focus-visible:ring-2"
                  >
                    <input
                      type="radio"
                      name="color"
                      checked={draft.color === color}
                      onChange={() => set({ color })}
                      aria-label={color}
                      className="sr-only"
                    />
                    <span className="size-7 rounded-full" style={{ backgroundColor: color }} />
                  </label>
                ))}
                <label className="type-body text-fg-muted flex items-center gap-2.5">
                  <input
                    type="color"
                    value={draft.color}
                    onChange={(event) => set({ color: event.target.value.toLowerCase() })}
                    className="focus-ring size-9 cursor-pointer rounded-lg bg-transparent"
                  />
                  {t('settings.ownColor')}
                </label>
              </div>
            </fieldset>
            <Conditional.If condition={!!sample}>
              <div inert className="border-border h-120 overflow-hidden rounded-lg border">
                <div className="w-[166.67%] origin-top-left scale-60 rtl:origin-top-right">
                  <SamplePaper look={draft} />
                </div>
              </div>
            </Conditional.If>
          </Panel>
          <Products />
          <Panel title={t('settings.keep')} hint={t('settings.keepHint')}>
            <button
              type="button"
              onClick={() => download('books.json', JSON.stringify(book, null, 2), 'application/json')}
              className={cn(TEXT_BUTTON, 'self-start')}
            >
              {t('settings.download')}
            </button>
          </Panel>
        </div>
      </div>
    </Page>
  );
};

const SamplePaper: FC<{ look: SettingsRow }> = ({ look }) => {
  const { book } = useBook();
  const doc = book.documents.find((one) => one.kind === 'invoice' && one.status === 'sent');
  if (!doc) return null;
  return <DocPaper doc={{ ...doc, sender: { ...doc.sender, ...look.sender } }} look={look} payments={[]} />;
};

/** The price list: a name typed in an invoice brings its price along. */
const Products: FC = () => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { book } = useBook();
  const [editing, setEditing] = useState<{ product?: Product } | null>(null);
  return (
    <Panel
      title={t('products.title')}
      hint={t('products.hint')}
      action={
        <button type="button" onClick={() => setEditing({})} className={TEXT_BUTTON}>
          {t('products.new')}
        </button>
      }
    >
      <ul>
        {book.products.map((product) => (
          <li key={product.id} className="border-border-subtle flex min-h-12 items-center gap-3 border-b last:border-0">
            <span className="own-direction type-body text-fg min-w-0 grow truncate font-bold">{product.name}</span>
            <span className="type-body text-fg-muted">{t('products.tax', { percent: product.tax })}</span>
            <span className="type-strong text-fg">{formatPrice(product.price, book.settings.currency, currentLanguage)}</span>
            <button
              type="button"
              aria-label={t('products.edit', { name: product.name })}
              onClick={() => setEditing({ product })}
              className={ICON_BUTTON}
            >
              <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
            </button>
          </li>
        ))}
      </ul>
      <Conditional.If condition={!book.products.length}>
        <Nothing>{t('products.none')}</Nothing>
      </Conditional.If>
      <Conditional.If condition={!!editing}>
        <ProductForm product={editing?.product} onClose={() => setEditing(null)} />
      </Conditional.If>
    </Panel>
  );
};

const ProductForm: FC<{ product?: Product; onClose: () => void }> = ({ product, onClose }) => {
  const { t } = useAppTranslation('books');
  const { book } = useBook();
  const { isBusy, save, remove } = useBookActions();
  const [name, setName] = useState(product?.name ?? '');
  const [price, setPrice] = useState(product ? product.price.toFixed(2) : '');
  const [tax, setTax] = useState(String(product?.tax ?? book.settings.tax));
  const handleSave = async () => {
    if (
      await save(
        'products',
        { ...product, name: name.trim(), price: Number(price) || 0, tax: Math.min(100, Number(tax) || 0) },
        t('products.saved'),
      )
    )
      onClose();
  };
  const handleDelete = async () => {
    if (product && (await remove('products', product.id, t('products.deleted')))) onClose();
  };
  return (
    <SideForm
      open
      onOpenChange={onClose}
      title={t(product ? 'products.editTitle' : 'products.new')}
      isBusy={isBusy}
      isIncomplete={!name.trim()}
      onSave={() => void handleSave()}
      aside={
        <Conditional.If condition={!!product}>
          <button type="button" disabled={isBusy} onClick={() => void handleDelete()} className={cn(TEXT_BUTTON, 'text-danger!')}>
            {t('delete')}
          </button>
        </Conditional.If>
      }
    >
      <TextField label={t('products.name')} maxLength={200} value={name} onChange={setName} />
      <div className="grid grid-cols-2 gap-6">
        <NumberField
          label={t('products.price', { currency: book.settings.currency })}
          placeholder="0.00"
          value={price}
          onChange={setPrice}
        />
        <NumberField label={t('settings.tax')} value={tax} onChange={setTax} />
      </div>
    </SideForm>
  );
};
