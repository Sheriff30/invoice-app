'use client';

import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@hooks/shared';

import { accountBooks, accountPortal } from '@api/handlers/accountBooks';
import { demoBooks, demoPortal } from '@api/handlers/demoBooks';
import { DEMO_TOKEN } from '@constants';

const LOOK_AGAIN_MS = 60_000;

/** The account's books once signed in, the demo's before that; each under its own key, so they never mix. */
export const useBookStore = () => {
  const { currentUser } = useAuth();
  return { store: currentUser ? accountBooks : demoBooks, queryKey: ['book', currentUser?.userId ?? 'demo'], isDemo: !currentUser };
};

export const useBookQuery = () => {
  const { store, queryKey } = useBookStore();
  // Clients read, sign and answer while this is open.
  return useQuery({ queryKey, queryFn: store.read, refetchInterval: LOOK_AGAIN_MS });
};

export const portalFor = (token: string) => (token.startsWith(DEMO_TOKEN) ? demoPortal : accountPortal);

/** A document as its client sees it. */
export const useSharedDocQuery = (token: string) =>
  useQuery({ queryKey: ['shared', token], queryFn: () => portalFor(token).open(token), retry: 1 });
