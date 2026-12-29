'use client';

import type { FC } from 'react';

import { encode } from 'uqr';

/** An address to point a phone at. Dark squares as one path, so it prints sharp. */
export const QrCode: FC<{ value: string; label: string; className?: string }> = ({ value, label, className }) => {
  const { data, size } = encode(value, { ecc: 'M', border: 0 });
  const path = data.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : []))).join('');
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className={className}>
      <path d={path} fill="currentColor" />
    </svg>
  );
};
