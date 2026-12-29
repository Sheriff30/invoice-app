import { type FC, useState } from 'react';

import { Conditional } from '@components/utils';

import { atHome, habitsOf, isOpen, leftOf, addUp } from '@books';

import { KitLink, useBook } from '@contexts';
import { useAppTranslation } from '@hooks/shared';

import { ArrowNextIcon } from '@assets/icons';
import { cn } from '@utils';
import { FULL_ROUTES_PATH } from '@routes';

import { Search } from 'lucide-react';

import { PillButton } from '../invoices/PillButton';
import { Nothing, Page, useMoney } from '../parts';
import { ClientForm } from './ClientForm';
import { Initial } from './Initial';

export const Clients: FC = () => {
  const { t } = useAppTranslation('books');
  const { t: tNav } = useAppTranslation('nav');
  const { book } = useBook();
  const { money } = useMoney();
  const [wanted, setWanted] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const habits = habitsOf(book);

  const rows = book.clients
    .filter((client) => [client.name, client.email, client.city].some((text) => text.toLowerCase().includes(wanted.trim().toLowerCase())))
    .map((client) => {
      const docs = book.documents.filter((doc) => doc.clientId === client.id && doc.kind === 'invoice' && doc.status === 'sent');
      return {
        client,
        billed: addUp(docs.map((doc) => atHome(doc.total, doc))),
        owed: addUp(docs.filter(isOpen).map((doc) => atHome(leftOf(doc), doc))),
        habit: habits.get(client.id),
      };
    })
    .toSorted((a, b) => Number(a.client.isArchived) - Number(b.client.isArchived) || b.owed - a.owed || b.billed - a.billed);

  return (
    <Page
      title={tNav('clients')}
      hint={t('clients.count', { count: book.clients.length })}
      actions={<PillButton onClick={() => setIsAdding(true)}>{t('clients.new')}</PillButton>}
    >
      <label className="text-label focus-within:text-brand flex h-8 items-center gap-3 px-1 transition-colors">
        <Search aria-hidden className="size-4 shrink-0" strokeWidth={2} />
        <span className="sr-only">{t('clients.search')}</span>
        <input
          type="search"
          value={wanted}
          dir="auto"
          placeholder={t('clients.search')}
          onChange={(event) => setWanted(event.target.value)}
          className="type-body text-fg placeholder:text-label h-full grow bg-transparent outline-none"
        />
      </label>
      <ul className="flex flex-col gap-3">
        {rows.map(({ client, billed, owed, habit }) => (
          <li key={client.id}>
            <KitLink
              href={`${FULL_ROUTES_PATH.BOOKS.CLIENTS}/${client.id}`}
              className={cn(
                'bg-surface shadow-panel rounded-panel hover:border-brand focus-ring grid min-h-18 grid-cols-[auto_1fr_auto] items-center gap-4 border border-transparent px-5 py-3 transition-colors',
                'tablet:grid-cols-[auto_1fr_9rem_9rem_9rem_auto]',
                client.isArchived && 'opacity-60',
              )}
            >
              <Initial name={client.name} />
              <span className="min-w-0">
                <span className="own-direction type-strong-tall text-fg block truncate">{client.name}</span>
                <span className="own-direction type-body text-fg-muted block truncate">{client.email || client.city}</span>
              </span>
              <Cell
                label={t('clients.pays')}
                value={
                  habit
                    ? t(habit.delay > 0 ? 'clients.late' : habit.delay < 0 ? 'clients.early' : 'clients.onTime', {
                        count: Math.abs(habit.delay),
                      })
                    : '\u2013'
                }
                isWide
              />
              <Cell label={t('clients.billed')} value={money(billed)} isWide />
              <Cell label={t('clients.owes')} value={owed ? money(owed) : '\u2013'} isStrong={owed > 0} />
              <ArrowNextIcon className="text-brand tablet:block hidden rtl:-scale-x-100" />
            </KitLink>
          </li>
        ))}
      </ul>
      <Conditional.If condition={!rows.length}>
        <Nothing>{t(book.clients.length ? 'clients.noMatch' : 'clients.none')}</Nothing>
      </Conditional.If>
      <Conditional.If condition={isAdding}>
        <ClientForm open onOpenChange={setIsAdding} />
      </Conditional.If>
    </Page>
  );
};

const Cell: FC<{ label: string; value: string; isWide?: boolean; isStrong?: boolean }> = ({ label, value, isWide, isStrong }) => (
  <span className={cn('text-end', isWide && 'tablet:block hidden')}>
    <span className="type-line text-label block">{label}</span>
    <span className={cn('type-strong mt-2 block', isStrong ? 'text-fg' : 'text-fg-muted')}>{value}</span>
  </span>
);
