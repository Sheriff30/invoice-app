'use client';

import { createContext, type FC, type ReactNode, useContext } from 'react';

import type { Book } from '@app-types';

type OpenBook = { book: Book; /** `yyyy-MM-dd`, here. */ today: string };

const BookContext = createContext<OpenBook | null>(null);

/** The books, once they have been read: every page under it can count on them. */
export const BookProvider: FC<OpenBook & { children: ReactNode }> = ({ book, today, children }) => (
  <BookContext value={{ book, today }}>{children}</BookContext>
);

export const useBook = (): OpenBook => {
  const open = useContext(BookContext);
  if (!open) throw new Error('useBook must be used under a BookProvider');
  return open;
};
