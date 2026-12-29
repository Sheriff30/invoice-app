import { type FC, useState } from 'react';

import { Popover } from '@components/ui';

import { useAppTranslation } from '@hooks/shared';

import { Menu } from 'lucide-react';

import { NavLinks } from './NavLinks';

/** The same pages behind a button, where there is no room for the bar. */
export const NavMenu: FC<{ className: string }> = ({ className }) => {
  const { t } = useAppTranslation('invoices');
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger aria-label={t('nav.label')} className={className}>
        <Menu aria-hidden className="size-6" strokeWidth={1.75} />
      </Popover.Trigger>
      <Popover.Content
        align="start"
        sideOffset={14}
        collisionPadding={12}
        aria-label={t('nav.label')}
        className="shadow-popup rounded-panel w-64 p-2"
      >
        <nav aria-label={t('nav.label')}>
          <NavLinks look="words" onGo={() => setIsOpen(false)} />
        </nav>
      </Popover.Content>
    </Popover>
  );
};
