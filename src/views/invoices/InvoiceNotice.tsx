import type { FC, ReactNode } from 'react';

type InvoiceNoticeProps = { title: string; hint: string; children?: ReactNode };

/** The design's empty screen, for whenever there is no invoice to show. */
export const InvoiceNotice: FC<InvoiceNoticeProps> = ({ title, hint, children }) => (
  <section className="flex flex-col items-center text-center">
    <img src="/empty.svg" alt="" width={242} height={200} className="tablet:w-60.5 h-auto w-48.5" />
    <h2 className="type-heading text-fg tablet:mt-19.25 mt-10">{title}</h2>
    <p className="type-line text-fg-muted mt-6 max-w-56 text-balance">{hint}</p>
    <div className="mt-6 empty:hidden">{children}</div>
  </section>
);
