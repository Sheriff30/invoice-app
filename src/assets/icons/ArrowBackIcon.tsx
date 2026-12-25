import type { ComponentProps, FC } from 'react';

const ArrowBackIcon: FC<ComponentProps<'svg'>> = (props) => (
  <svg width="7" height="10" viewBox="0 0 7 10" fill="none" aria-hidden {...props}>
    <path d="M6.342.886L2.114 5.114l4.228 4.228" stroke="currentColor" strokeWidth="2" fill="none" fillRule="evenodd" />
  </svg>
);

export default ArrowBackIcon;
