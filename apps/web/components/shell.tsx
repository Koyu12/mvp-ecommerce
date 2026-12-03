import type { Category } from '@mvp/shared';
import '@tabler/icons-webfont/dist/tabler-icons.min.css';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { api } from '../lib/api';
import '../styles/tokens.css';
import '../styles/components.css';
import '../styles/layout.css';
import '../styles/pages.css';
import { CartDrawer } from './cart-drawer';
import { CartProvider } from './cart-provider';
import { Footer } from './footer';
import { Header } from './header';
import { ToastProvider } from './toast';

// The storefront shell: header, footer, Cart drawer and toast. `.raku` scopes the handoff's element styles, so Admin stays as it is.
// It reads the live Lines for the menu, so it renders per request (there is no API at build).
export async function Shell({ children }: { children: ReactNode }) {
  await connection();
  const lines = (await api<Category[]>('/categories').catch(() => null))?.data ?? [];
  return (
    <div className="raku">
      <ToastProvider>
        <CartProvider>
          <Header lines={lines} />
          {children}
          <Footer lines={lines} />
          <CartDrawer />
        </CartProvider>
      </ToastProvider>
    </div>
  );
}
