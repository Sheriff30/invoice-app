import type { FC } from 'react';
import { useLocation } from 'react-router';

import { useQueryClient } from '@tanstack/react-query';

import { DropdownMenu } from '@components/ui';
import { Conditional } from '@components/utils';

import type { Currency } from '@app-types';

import { KitLink } from '@contexts';
import { useAppTranslation, useAuth, useNewInvoiceCurrency, useToast } from '@hooks/shared';

import { resetDemoInvoices } from '@api/handlers/demoInvoices';
import { CURRENCIES } from '@constants';
import { FULL_ROUTES_PATH } from '@routes';

import { Coins, LogIn, LogOut, RotateCcw, UserPlus, UserRound } from 'lucide-react';

const ITEM = 'h-10 gap-3 px-3 font-medium';

/** Whose invoices these are: a way in for a visitor, the person's own menu once signed in. */
export const AccountMenu: FC = () => {
  const { t } = useAppTranslation('invoices');
  const { currentUser, isAuthed, signOut } = useAuth();
  const { pathname } = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useNewInvoiceCurrency();

  const name = currentUser?.name.trim() || currentUser?.email || '';
  const [initial] = name;
  /** Back to the page they were on, once they are in. */
  const next = `?next=${encodeURIComponent(pathname)}`;

  const handleReset = () => {
    resetDemoInvoices();
    void queryClient.invalidateQueries({ queryKey: ['invoices'] });
    toast({ title: t('account.resetDone'), tone: 'success' });
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger
        aria-label={isAuthed ? t('account.open', { name }) : t('account.guest')}
        className="desktop:size-10 size-8 cursor-pointer rounded-full"
      >
        <Conditional>
          <Conditional.If condition={isAuthed}>
            <span className="bg-brand type-strong flex size-full items-center justify-center rounded-full text-white uppercase">
              {initial}
            </span>
          </Conditional.If>
          <Conditional.Else>
            <span className="border-nav-icon text-nav-icon hover:border-nav-icon-hover hover:text-nav-icon-hover flex size-full items-center justify-center rounded-full border border-dashed transition-colors">
              <UserRound aria-hidden className="size-5" />
            </span>
          </Conditional.Else>
        </Conditional>
      </DropdownMenu.Trigger>

      <DropdownMenu.Content align="end" sideOffset={14} collisionPadding={16} className="shadow-popup rounded-panel w-72 p-2">
        <Conditional>
          <Conditional.If condition={isAuthed}>
            <DropdownMenu.Label className="px-3 py-2">
              <bdi className="type-strong-tall text-fg block truncate">{name}</bdi>
              <bdi className="type-body text-fg-muted block truncate">{currentUser?.email}</bdi>
            </DropdownMenu.Label>
          </Conditional.If>
          <Conditional.Else>
            <DropdownMenu.Label className="px-3 py-2">
              <span className="type-strong-tall text-fg block">{t('account.demo')}</span>
              <span className="type-body text-fg-muted block">{t('account.demoHint')}</span>
            </DropdownMenu.Label>
          </Conditional.Else>
        </Conditional>
        <DropdownMenu.Separator />

        <Conditional.If condition={!isAuthed}>
          <DropdownMenu.Item asChild className={ITEM}>
            <KitLink href={`${FULL_ROUTES_PATH.AUTH.SIGN_UP}${next}`}>
              <UserPlus aria-hidden />
              {t('account.signUp')}
            </KitLink>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={ITEM}>
            <KitLink href={`${FULL_ROUTES_PATH.AUTH.LOGIN}${next}`}>
              <LogIn aria-hidden className="rtl:-scale-x-100" />
              {t('account.signIn')}
            </KitLink>
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
        </Conditional.If>

        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger className={ITEM}>
            <Coins aria-hidden />
            {t('account.currency')}
          </DropdownMenu.SubTrigger>
          <DropdownMenu.Portal>
            <DropdownMenu.SubContent collisionPadding={16} className="shadow-popup rounded-panel p-2">
              <DropdownMenu.RadioGroup value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
                {CURRENCIES.map((code) => (
                  <DropdownMenu.RadioItem key={code} value={code} className="h-9">
                    {t(`currency.${code}`)}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.SubContent>
          </DropdownMenu.Portal>
        </DropdownMenu.Sub>

        <Conditional>
          <Conditional.If condition={isAuthed}>
            <DropdownMenu.Item onSelect={signOut} className={ITEM}>
              <LogOut aria-hidden className="rtl:-scale-x-100" />
              {t('account.signOut')}
            </DropdownMenu.Item>
          </Conditional.If>
          <Conditional.Else>
            <DropdownMenu.Item onSelect={handleReset} className={ITEM}>
              <RotateCcw aria-hidden />
              {t('account.reset')}
            </DropdownMenu.Item>
          </Conditional.Else>
        </Conditional>
      </DropdownMenu.Content>
    </DropdownMenu>
  );
};
