import type { FC } from 'react';

import { Conditional } from '@components/utils';

import type { Doc, DocEvent, EventKind } from '@app-types';

import { KitLink, useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { cn, formatDay, toDay } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Ban, BellRing, Check, CircleHelp, Eye, FilePlus2, HandCoins, Pencil, PiggyBank, Send, X } from 'lucide-react';

import { useMoney } from '../parts';

const ICON: Record<EventKind, typeof Check> = {
  created: FilePlus2,
  sent: Send,
  viewed: Eye,
  accepted: Check,
  declined: X,
  paid: PiggyBank,
  reminded: BellRing,
  said_paid: HandCoins,
  asked: CircleHelp,
  voided: Ban,
  edited: Pencil,
};

type TimelineProps = {
  events: DocEvent[];
  /** Whose document it is, where they are all of one. */ who?: string;
  /** Names each document: for a list that holds several. */ docs?: Map<string, Doc>;
};

/** What has happened, newest first. What the client did stands out. */
export const Timeline: FC<TimelineProps> = ({ events, who, docs }) => {
  const { t, currentLanguage } = useAppTranslation('books');
  const { today } = useBook();
  const { money } = useMoney();
  const time = new Intl.DateTimeFormat(currentLanguage === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <ol className="flex flex-col">
      {events.map((event) => {
        const Icon = ICON[event.what];
        const at = new Date(event.at);
        const on = toDay(at);
        const doc = docs?.get(event.documentId);
        const { amount, name, body, reason, how } = event.detail;
        return (
          <li key={event.id} className="group flex gap-4">
            <span aria-hidden className="flex flex-col items-center">
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full',
                  event.isTheirs ? 'bg-brand text-white' : 'bg-quiet text-quiet-fg',
                )}
              >
                <Icon className="size-4" strokeWidth={2} />
              </span>
              <span className="bg-border w-px grow group-last:hidden" />
            </span>
            <div className="min-w-0 grow pt-1.5 pb-5">
              <p className="type-strong-tall text-fg">
                {t(`events.${event.what}`, {
                  name: name ?? doc?.client.name ?? who ?? '',
                  amount: typeof amount === 'number' ? money(amount, doc?.currency) : '',
                  how: how ? t(`share.ways.${String(how) as 'email'}`) : '',
                })}
                <Conditional.If condition={!event.isSeen}>
                  <span className="bg-danger ms-2 inline-block size-2 rounded-full align-middle">
                    <span className="sr-only">{t('overview.unseen')}</span>
                  </span>
                </Conditional.If>
              </p>
              <Conditional.If condition={!!(body || reason)}>
                <p dir="auto" className="type-prose text-fg bg-quiet mt-2 rounded-lg px-3.5 py-2.5 wrap-anywhere">
                  {body || reason}
                </p>
              </Conditional.If>
              <p className="type-body text-fg-muted mt-1">
                <Conditional.If condition={!!doc}>
                  <>
                    <KitLink
                      href={`${FULL_ROUTES_PATH.INVOICES.VIEW}/${doc?.code}`}
                      className="text-brand focus-ring rounded-sm font-bold hover:underline"
                    >
                      <bdi dir="ltr">#{doc?.code}</bdi>
                    </KitLink>{' '}
                    <bdi>{doc?.client.name}</bdi>
                    {', '}
                  </>
                </Conditional.If>
                {on === today ? t('today') : formatDay(on, currentLanguage)} {time.format(at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
};
