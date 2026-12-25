import type { ComponentProps, FC } from 'react';

const InvoiceLogo: FC<ComponentProps<'svg'>> = (props) => (
  <svg width="28" height="26" viewBox="0 0 28 26" fill="none" aria-hidden {...props}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M20.513 0C24.965 2.309 28 6.91 28 12.21 28 19.826 21.732 26 14 26S0 19.826 0 12.21C0 6.91 3.035 2.309 7.487 0L14 12.9z"
    />
  </svg>
);

export default InvoiceLogo;
