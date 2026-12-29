import { type FC, useState } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';

import { QrCode } from '@components/plot';
import { Conditional } from '@components/utils';

import type { Doc } from '@app-types';
import { daysLate, leftOf, nextDue, shownStatus } from '@books';

import { useBook } from '@contexts';
import { useBookActions } from '@hooks/mutations';
import { useAppTranslation, useToast } from '@hooks/shared';

import { cn, formatDay, formatPrice } from '@utils';

import { Copy, Mail, MessageCircle, X } from 'lucide-react';

import { AreaField, ICON_BUTTON } from '../parts';
import { sharedUrl } from './docDefaults';

const TONES = ['kind', 'plain', 'firm'] as const;
type Tone = (typeof TONES)[number];
const DAYS_FIRM = 30;

type ShareFormProps = { doc: Doc; isReminder: boolean; open: boolean; onOpenChange: (open: boolean) => void };

const WAY =
  'type-strong text-fg border-border hover:border-brand focus-ring flex h-12 grow cursor-pointer items-center justify-center gap-2.5 rounded-full border px-5 transition-colors';

/** The words to send with a document, or to ask after one, in the client's language, and the ways to send them. */
export const ShareForm: FC<ShareFormProps> = ({ doc, isReminder, open, onOpenChange }) => {
  const { t, i18n } = useAppTranslation('books');
  const { toast } = useToast();
  const { today } = useBook();
  const { run } = useBookActions();
  const late = daysLate(doc, today);
  const [tone, setTone] = useState<Tone>(late > DAYS_FIRM ? 'firm' : late ? 'plain' : 'kind');

  const url = sharedUrl(doc.token);
  const tPaper = i18n.getFixedT(doc.language, 'paper');
  const due = nextDue(doc);
  const words = {
    name: doc.client.name ?? '',
    sender: doc.sender.name ?? '',
    code: doc.code,
    amount: formatPrice(isReminder ? (late ? (due?.left ?? leftOf(doc)) : leftOf(doc)) : doc.total, doc.currency, doc.language),
    day: formatDay(due?.on ?? doc.dueOn, doc.language),
    count: late,
    url,
  };
  const about = doc.kind === 'quote' ? 'quote' : 'invoice';
  const reminder = late ? (`remind.${tone}` as const) : 'remind.soon';
  const written = tPaper(isReminder ? reminder : `send.${about}`, words);
  // What was changed by hand stays until the tone does.
  const [edited, setEdited] = useState<string | null>(null);
  const body = edited ?? written;
  const subject = tPaper(isReminder ? 'remind.subject' : `send.${about}Subject`, words);
  const phone = (doc.client.phone ?? '').replaceAll(/\D/g, '');

  const handleSent = (how: string) => {
    if (isReminder) void run((store) => store.remind(doc.id, { how, tone }));
  };
  const handleTone = (next: Tone) => {
    setTone(next);
    setEdited(null);
  };
  const handleCopy = (text: string, said: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast({ title: said, tone: 'success' }),
      () => toast({ title: text, autoClose: false }),
    );
  };
  const handleCopyBody = () => {
    handleSent('copy');
    handleCopy(body, t('share.copied'));
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bg-overlay data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 fixed inset-0 z-50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="bg-surface shadow-popup rounded-panel data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 tablet:p-10 fixed inset-x-4 top-1/2 z-50 mx-auto flex max-h-[92dvh] max-w-160 -translate-y-1/2 flex-col gap-6 overflow-y-auto p-6 outline-none"
        >
          <header className="flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="type-panel-title text-fg">
              {t(isReminder ? 'share.remindTitle' : 'share.title', { name: doc.client.name })}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label={t('close')} className={ICON_BUTTON}>
              <X aria-hidden className="size-5" strokeWidth={2} />
            </DialogPrimitive.Close>
          </header>

          <Conditional.If condition={isReminder && late > 0}>
            <div role="radiogroup" aria-label={t('share.tone')} className="bg-quiet flex rounded-full p-1">
              {TONES.map((one) => (
                <button
                  key={one}
                  type="button"
                  role="radio"
                  aria-checked={tone === one}
                  onClick={() => handleTone(one)}
                  className={cn(
                    'type-strong focus-ring h-10 grow cursor-pointer rounded-full pt-0.5 transition-colors',
                    tone === one ? 'bg-brand text-white' : 'text-quiet-fg',
                  )}
                >
                  {t(`share.tones.${one}`)}
                </button>
              ))}
            </div>
          </Conditional.If>

          <AreaField label={t('share.words')} lang={doc.language} dir="auto" rows={9} value={body} onChange={setEdited} />

          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/${phone}?text=${encodeURIComponent(body)}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => handleSent('whatsapp')}
              className={WAY}
            >
              <MessageCircle aria-hidden className="size-4.5" strokeWidth={1.75} />
              WhatsApp
            </a>
            <a
              href={`mailto:${encodeURIComponent(doc.client.email ?? '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
              onClick={() => handleSent('email')}
              className={WAY}
            >
              <Mail aria-hidden className="size-4.5" strokeWidth={1.75} />
              {t('share.email')}
            </a>
            <button type="button" onClick={handleCopyBody} className={WAY}>
              <Copy aria-hidden className="size-4.5" strokeWidth={1.75} />
              {t('share.copy')}
            </button>
          </div>

          <div className="border-border flex items-center gap-5 border-t pt-6">
            <QrCode value={url} label={t('share.qr')} className="text-fg size-20 shrink-0" />
            <div className="min-w-0 grow">
              <p className="type-strong-tall text-fg">{t('share.page')}</p>
              <p className="type-body text-fg-muted mt-1">
                {t(shownStatus(doc, today) === 'draft' ? 'share.pageDraft' : `share.pageHint.${about}`)}
              </p>
              <p className="mt-3 flex items-center gap-2">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  dir="ltr"
                  className="type-body text-brand focus-ring min-w-0 truncate rounded-sm underline underline-offset-2"
                >
                  {url.replace(/^https?:\/\//, '')}
                </a>
                <button
                  type="button"
                  aria-label={t('share.copyLink')}
                  onClick={() => handleCopy(url, t('share.linkCopied'))}
                  className={ICON_BUTTON}
                >
                  <Copy aria-hidden className="size-4" strokeWidth={1.75} />
                </button>
              </p>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
