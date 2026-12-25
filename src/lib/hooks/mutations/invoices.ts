'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Invoice, InvoiceForSaveDto } from '@app-types';

import { useInvoiceStore } from '../queries/invoices';

type InvoiceToSave = {
  /** Left out for a new invoice. */
  id?: string;
  invoice: InvoiceForSaveDto;
  status: 'draft' | 'pending';
};

/** The store answers with the invoice as saved, so the screens change without loading the list again. */
const useStoredInvoices = () => {
  const queryClient = useQueryClient();
  const { store, queryKey } = useInvoiceStore();
  const change = async (update: (invoices: Invoice[]) => Invoice[]) => {
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData<Invoice[]>(queryKey, (invoices) => invoices && update(invoices));
  };
  const replace = (saved: Invoice) => change((invoices) => invoices.map((invoice) => (invoice.id === saved.id ? saved : invoice)));
  return { store, change, replace };
};

export function useSaveInvoiceMutation() {
  const { store, change, replace } = useStoredInvoices();

  return useMutation({
    mutationFn: ({ id, invoice, status }: InvoiceToSave) => (id ? store.update(id, invoice, status) : store.create(invoice, status)),
    onSuccess: (saved, { id }) => (id ? replace(saved) : change((invoices) => [saved, ...invoices])),
  });
}

export function useMarkAsPaidMutation() {
  const { store, replace } = useStoredInvoices();
  return useMutation({ mutationFn: store.markAsPaid, onSuccess: replace });
}

export function useDeleteInvoiceMutation() {
  const { store, change } = useStoredInvoices();
  return useMutation({
    mutationFn: store.remove,
    onSuccess: (_, id) => change((invoices) => invoices.filter((invoice) => invoice.id !== id)),
  });
}
