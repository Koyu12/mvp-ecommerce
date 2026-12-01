'use client';

import type { Cart } from '@mvp/shared';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { authClient, ensureSession } from '../lib/auth-client';
import { useToast } from './toast';

type CartState = {
  cart: Cart | null;
  count: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  // Adds one of a Variant, creating the Guest session first if there is no session at all. Answers an error message, or null.
  add: (variantId: string) => Promise<string | null>;
  setQuantity: (variantId: string, quantity: number) => Promise<void>;
  remove: (variantId: string) => Promise<void>;
};

const CartContext = createContext<CartState | null>(null);

export const useCart = () => {
  const state = useContext(CartContext);
  if (!state) throw new Error('useCart needs a CartProvider');
  return state;
};

// The visitor's Cart for the header count and the drawer. It only reads when a session exists: browsing never creates one.
export function CartProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const session = authClient.useSession();
  const userId = session.data?.user.id;
  const [cart, setCart] = useState<Cart | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!userId) return setCart(null);
    void api<Cart>('/cart').then((r) => setCart(r.data));
  }, [userId]);

  const add = useCallback(
    async (variantId: string) => {
      const guest = await ensureSession();
      if (guest.error) return guest.error.message ?? 'Belum bisa menyimpan keranjang. Coba lagi.';
      const result = await api<Cart>('/cart/items', 'POST', { variantId, quantity: 1 });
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
    () => ({ cart, count: cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0, open, setOpen, add, setQuantity, remove }),
    [cart, open, add, setQuantity, remove],
  );
  return <CartContext value={value}>{children}</CartContext>;
}
