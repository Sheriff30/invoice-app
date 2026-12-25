import type { FC } from 'react';

/** An invoice's number, its # quieter than the rest. Left to right in every language. */
export const InvoiceCode: FC<{ code: string; className?: string }> = ({ code, className = 'type-strong text-fg' }) => (
  <bdi dir="ltr" className={className}>
    <span className="text-nav-icon">#</span>
    {code}
  </bdi>
);
