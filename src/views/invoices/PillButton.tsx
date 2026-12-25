import type { ComponentProps, FC } from 'react';

import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@utils';

const pillVariants = cva(
  'type-strong focus-ring flex h-12 shrink-0 cursor-pointer items-center justify-center rounded-full px-6 pt-0.5 whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-60',
  {
    variants: {
      look: {
        brand: 'bg-brand hover:bg-brand-light text-white',
        quiet: 'bg-quiet text-quiet-fg hover:bg-quiet-hover hover:text-quiet-hover-fg',
        deep: 'bg-deep text-deep-fg hover:bg-deep-hover',
        danger: 'bg-danger hover:bg-danger-light text-white',
      },
    },
    defaultVariants: { look: 'brand' },
  },
);

type PillButtonProps = ComponentProps<'button'> & VariantProps<typeof pillVariants>;

/** The design's button, in its four colours. */
export const PillButton: FC<PillButtonProps> = ({ look, className, type = 'button', ...props }) => (
  <button type={type} className={cn(pillVariants({ look }), className)} {...props} />
);
