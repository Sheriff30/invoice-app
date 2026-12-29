import type { FC } from 'react';

import { Checkbox, Popover } from '@components/ui';

import type { ShownStatus } from '@app-types';

import { useAppTranslation } from '@hooks/shared';

import { ArrowDownIcon } from '@assets/icons';

type StatusFilterProps = {
  statuses: ShownStatus[];
  counts: Map<ShownStatus, unknown[]>;
  value: ShownStatus[];
  onChange: (value: ShownStatus[]) => void;
};

export const StatusFilter: FC<StatusFilterProps> = ({ statuses, counts, value, onChange }) => {
  const { t } = useAppTranslation('invoices');

  return (
    <Popover>
      <Popover.Trigger className="type-strong text-fg focus-ring group rounded-panel flex h-11 cursor-pointer items-center gap-3.25 pt-0.5">
        <span className="tablet:inline hidden">{t('list.filter')}</span>
        <span className="tablet:hidden">{t('list.filterShort')}</span>
        <ArrowDownIcon className="text-brand transition-transform group-data-[state=open]:rotate-180" />
      </Popover.Trigger>
      <Popover.Content
        sideOffset={9}
        collisionPadding={16}
        aria-label={t('list.filter')}
        className="shadow-popup rounded-panel flex w-48 flex-col p-0 py-4"
      >
        {statuses.map((status) => (
          <label key={status} className="group/option type-strong text-fg flex h-8 cursor-pointer items-center gap-3.25 px-6">
            <Checkbox
              checked={value.includes(status)}
              onCheckedChange={(checked) => onChange(statuses.filter((s) => (s === status ? checked === true : value.includes(s))))}
              className="bg-box group-hover/option:border-brand data-[state=checked]:border-brand data-[state=checked]:bg-brand border-transparent text-white"
            />
            <span className="grow">{t(`status.${status}`)}</span>
            <span className="type-line text-fg-muted">{counts.get(status)?.length ?? 0}</span>
          </label>
        ))}
      </Popover.Content>
    </Popover>
  );
};
