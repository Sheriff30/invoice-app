'use client';

import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import type { Book, BookStore, Fresh, TableName, Tables } from '@app-types';
import { useAppTranslation, useToast } from '@hooks/shared';

import { useBookStore } from '../queries/books';

const REFUSALS = [
  'too_many',
  'already_sent',
  'is_paid',
  'below_paid',
  'has_payments',
  'not_open',
  'too_much',
  'is_void',
  'not_signed',
  'answered',
  'expired',
] as const;
type Refusal = (typeof REFUSALS)[number];

/** Which of the books' own rules said no; null when it was the connection. */
export const refusalOf = (error: unknown): Refusal | null => {
  const said = error instanceof Error ? error.message : String((error as { message?: string } | null)?.message ?? '');
  return REFUSALS.find((refusal) => refusal === said) ?? null;
};

/** Changes the books, then reads them again. What was saved shows at once; what follows from it, a moment later. */
export const useBookActions = () => {
  const { store, queryKey, isDemo } = useBookStore();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useAppTranslation('books');
  const [isBusy, setIsBusy] = useState(false);

  const put = <K extends TableName>(table: K, saved: Tables[K]) =>
    queryClient.setQueryData<Book>(queryKey, (book) => {
      if (!book) return book;
      const rows = book[table] as Tables[K][];
      const isOld = rows.some((row) => row.id === saved.id);
      return { ...book, [table]: isOld ? rows.map((row) => (row.id === saved.id ? saved : row)) : [saved, ...rows] };
    });

  /** Runs something on the store. Answers with the result, or undefined once it has said what went wrong. */
  const run = async <T>(action: (store: BookStore) => Promise<T>, done?: string): Promise<{ value: T } | undefined> => {
    setIsBusy(true);
    try {
      const value = await action(store);
      await queryClient.invalidateQueries({ queryKey }, { cancelRefetch: true });
      if (done) toast({ title: done, tone: 'success' });
      return { value };
    } catch (error) {
      const refusal = refusalOf(error);
      toast({ title: refusal ? t(`refused.${refusal}`) : t('failed'), tone: refusal ? 'warning' : 'danger' });
      void queryClient.invalidateQueries({ queryKey });
      return undefined;
    } finally {
      setIsBusy(false);
    }
  };

  const save = async <K extends TableName>(table: K, row: Fresh<K>, done?: string): Promise<Tables[K] | undefined> => {
    const saved = await run(async (books) => {
      const value = await books.save(table, row);
      put(table, value);
      return value;
    }, done);
    return saved?.value;
  };

  const remove = (table: TableName, id: string, done?: string) => run((books) => books.remove(table, id), done);

  return { isBusy, isDemo, run, save, remove };
};
