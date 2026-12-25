'use client';

import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@hooks/shared';

import { demoInvoices } from '@api/handlers/demoInvoices';
import { accountInvoices } from '@api/handlers/invoices';

/** The account's invoices once signed in, the demo's before that; each under its own key, so they never mix. */
export const useInvoiceStore = () => {
  const { currentUser } = useAuth();
  return { store: currentUser ? accountInvoices : demoInvoices, queryKey: ['invoices', currentUser?.userId ?? 'demo'] };
};

export const useInvoicesQuery = () => {
  const { store, queryKey } = useInvoiceStore();
  return useQuery({ queryKey, queryFn: store.getAll });
};
