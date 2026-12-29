import type { FC, ReactNode } from 'react';

import { Conditional } from '@components/utils';

import { cn } from '@utils';

type PageProps = { title: string; hint?: ReactNode; actions?: ReactNode; children: ReactNode };

/** A page of the books: the design's heading, what can be done here, and the rest under it. */
export const Page: FC<PageProps> = ({ title, hint, actions, children }) => (
  <div className="book-column tablet:pt-15.25 desktop:pt-19.25 pt-8 pb-16 print:w-full print:p-0">
    <header className="flex flex-wrap items-start justify-between gap-4 print:hidden">
      <div className="tablet:pt-px pt-1">
        <h1 className="type-title text-fg">{title}</h1>
        <Conditional.If condition={!!hint}>
          <p className="type-line text-fg-muted tablet:mt-1.5 mt-0.75">{hint}</p>
        </Conditional.If>
      </div>
      <div className="flex flex-wrap items-center gap-3 empty:hidden">{actions}</div>
    </header>
    <div className="tablet:mt-11 mt-8 flex flex-col gap-6">{children}</div>
  </div>
);

type PanelProps = { title?: string; hint?: ReactNode; action?: ReactNode; className?: string; children: ReactNode };

/** One of the design's white panels, with a heading of its own. */
export const Panel: FC<PanelProps> = ({ title, hint, action, className, children }) => (
  <section aria-label={title} className={cn('bg-surface shadow-panel rounded-panel tablet:p-8 flex min-w-0 flex-col gap-5 p-6', className)}>
    <Conditional.If condition={!!title || !!action}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="type-strong-tall text-fg">{title}</h2>
          <Conditional.If condition={!!hint}>
            <p className="type-body text-fg-muted mt-1">{hint}</p>
          </Conditional.If>
        </div>
        {action}
      </header>
    </Conditional.If>
    {children}
  </section>
);

/** A number worth reading first, and what it is. */
export const Figure: FC<{ label: string; value: string; hint?: ReactNode; tone?: 'plain' | 'bad' | 'good' }> = ({
  label,
  value,
  hint,
  tone = 'plain',
}) => (
  <div className="bg-surface shadow-panel rounded-panel flex min-w-0 flex-col gap-2 p-6">
    <dt className="type-line text-label">{label}</dt>
    <dd
      className={cn(
        'type-heading truncate leading-7',
        tone === 'bad' && 'text-danger',
        tone === 'good' && 'text-good',
        tone === 'plain' && 'text-fg',
      )}
    >
      {value}
    </dd>
    <Conditional.If condition={!!hint}>
      <dd className="type-body text-fg-muted">{hint}</dd>
    </Conditional.If>
  </div>
);

export const Nothing: FC<{ children: ReactNode; action?: ReactNode }> = ({ children, action }) => (
  <div className="border-border rounded-panel type-prose text-fg-muted flex flex-col items-center gap-4 border border-dashed px-6 py-10 text-center text-balance">
    <p>{children}</p>
    {action}
  </div>
);

export const TEXT_BUTTON =
  'type-strong text-brand hover:text-brand-light focus-ring inline-flex min-h-6 cursor-pointer items-center gap-2 rounded-sm transition-colors disabled:cursor-default disabled:opacity-50';
export const ICON_BUTTON =
  'text-nav-icon hover:text-brand hover:bg-quiet focus-ring flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-default disabled:opacity-40';
