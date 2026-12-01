import type { Category } from '@mvp/shared';
import '@tabler/icons-webfont/dist/tabler-icons.min.css';
import type { ReactNode } from 'react';
import { CartDrawer } from '../../components/cart-drawer';
import { CartProvider } from '../../components/cart-provider';
import { Footer } from '../../components/footer';
import { Header } from '../../components/header';
import { ToastProvider } from '../../components/toast';
import { api } from '../../lib/api';
import '../../styles/tokens.css';
import '../../styles/components.css';
import '../../styles/layout.css';
import '../../styles/pages.css';

// Every page reads the live catalog, so none is prerendered at build (there is no API then).
export const dynamic = 'force-dynamic';

// The storefront shell. `.raku` scopes the handoff's element styles, so Admin and the other old pages stay as they are.
export default async function ShopLayout({ children }: { children: ReactNode }) {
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
