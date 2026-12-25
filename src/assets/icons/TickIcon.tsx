import type { ComponentProps, FC } from 'react';

const TickIcon: FC<ComponentProps<'svg'>> = (props) => (
  <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden {...props}>
    <path d="M1.5 4.5l2.124 2.124L8.97 1.28" stroke="currentColor" strokeWidth="2" fill="none" fillRule="evenodd" />
  </svg>
);

export default TickIcon;
