'use client';

import type { Cart } from '@mvp/shared';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { authClient, ensureSession } from '../lib/auth-client';
import { useToast } from './toast';

type CartState = {
  cart: Cart | null;
  // False until the first read answered (or until we know there is no session), so a page can show a skeleton.
  loaded: boolean;
  refresh: () => Promise<void>;
  count: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  // Adds one of a Variant, creating the Guest session first if there is no session at all. Answers an error message, or null.
  add: (variantId: string, quantity?: number) => Promise<string | null>;
  setQuantity: (variantId: string, quantity: number) => Promise<void>;
  remove: (variantId: string) => Promise<void>;
};

const CartContext = createContext<CartState | null>(null);

export const useCart = () => {
  const state = useContext(CartContext);
  if (!state) throw new Error('useCart needs a CartProvider');
  return state;
};

// The visitor's Cart for the header count, the drawer and the Cart page. It only reads when a session exists: browsing never creates one.
export function CartProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const session = authClient.useSession();
  const userId = session.data?.user.id;
  const [cart, setCart] = useState<Cart | null>(null);
  const [fetched, setFetched] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    const r = await api<Cart>('/cart');
    setCart(r.data);
    setFetched(true);
  }, []);
  useEffect(() => {
    if (session.isPending) return;
    if (!userId) {
      setCart(null);
      return setFetched(true);
    }
    void refresh();
  }, [userId, session.isPending, refresh]);

  const add = useCallback(
    async (variantId: string, quantity = 1) => {
      const guest = await ensureSession();
      if (guest.error) return guest.error.message ?? 'Belum bisa menyimpan keranjang. Coba lagi.';
      const result = await api<Cart>('/cart/items', 'POST', { variantId, quantity });
      if (result.error) return result.error.message ?? 'Belum bisa menambah ke keranjang. Coba lagi.';
      setCart(result.data);
      setOpen(true);
      toast('Ditambahkan ke keranjang.');
      return null;
    },
    [toast],
  );

  const change = useCallback(async (path: string, method: 'PUT' | 'DELETE', body?: unknown) => {
    const result = await api<Cart>(path, method, body);
    if (result.data) setCart(result.data);
    else void api<Cart>('/cart').then((r) => setCart(r.data));
  }, []);
  const setQuantity = useCallback((variantId: string, quantity: number) => change(`/cart/items/${variantId}`, 'PUT', { quantity }), [change]);
  const remove = useCallback((variantId: string) => change(`/cart/items/${variantId}`, 'DELETE'), [change]);

  const value = useMemo(
    () => ({ cart, loaded: fetched, refresh, count: cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0, open, setOpen, add, setQuantity, remove }),
    [cart, fetched, refresh, open, add, setQuantity, remove],
  );
  return <CartContext value={value}>{children}</CartContext>;
}
