'use client';

import type { FC } from 'react';

/** A signature as it was drawn, on a sheet 400 by 160. */
export const Signature: FC<{ path: string; label: string; className?: string }> = ({ path, label, className }) => (
  <svg role="img" aria-label={label} viewBox="0 0 400 160" className={className}>
    <path d={path} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
