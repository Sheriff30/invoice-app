import type { FC } from 'react';

import { cn } from '@utils';

const COLORS = [
  'bg-brand text-white',
  'bg-good text-canvas',
  'bg-wait text-canvas',
  'bg-sum text-white',
  'bg-danger text-white',
  'bg-box text-sum',
];

/** Someone's first letter, always on the same colour. */
export const Initial: FC<{ name: string; className?: string }> = ({ name, className }) => {
  const sum = [...name].reduce((total, letter) => total + (letter.codePointAt(0) ?? 0), 0);
  return (
    <span
      aria-hidden
      className={cn(
        'type-strong flex size-10 shrink-0 items-center justify-center rounded-full uppercase',
        COLORS[sum % COLORS.length],
        className,
      )}
    >
      {name.trim()[0]}
    </span>
  );
};
