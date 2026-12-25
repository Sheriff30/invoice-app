import type { ComponentProps, FC } from 'react';

const ArrowDownIcon: FC<ComponentProps<'svg'>> = (props) => (
  <svg width="11" height="7" viewBox="0 0 11 7" fill="none" aria-hidden {...props}>
    <path d="M1 1l4.228 4.228L9.456 1" stroke="currentColor" strokeWidth="2" fill="none" fillRule="evenodd" />
  </svg>
);

export default ArrowDownIcon;
