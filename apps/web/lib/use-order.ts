'use client';

import type { Order } from '@mvp/shared';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

const KEY = (id: string) => `raku:track:${id}`;

// Checkout remembers the Order number and contact for this tab, so the pages that follow can still read a Guest's Order
// through Track order when the session cookie is gone (a Guest without a session has no other way to this Order).
export function rememberTrack(order: { id: string; number: string }, contact: string) {
  try {
    sessionStorage.setItem(KEY(order.id), JSON.stringify({ number: order.number, contact }));
  } catch {
    // Storage can be blocked; the session is the main way in.
  }
}
const recall = (id: string) => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY(id)) ?? 'null') as { number: string; contact: string } | null;
  } catch {
    return null;
  }
};

// One of the visitor's Orders by id: through the session, else through Track order with what checkout remembered.
export function useOrder(id: string) {
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const load = useCallback(async () => {
    let found = (await api<Order>(`/orders/${id}`)).data;
    const tracked = recall(id);
    if (!found && tracked) found = (await api<Order>('/orders/track', 'POST', tracked)).data;
    setOrder(found);
    setState(found ? 'ready' : 'missing');
    return found;
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  return { order, state, reload: load };
}
