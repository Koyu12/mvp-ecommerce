import '@tabler/icons-webfont/dist/tabler-icons.min.css';
import type { ReactNode } from 'react';
import { ToastProvider } from '../../components/toast';
import '../../styles/tokens.css';
import '../../styles/components.css';
import '../../styles/layout.css';
import '../../styles/pages.css';

// The focused shell of Checkout, Payment and Sign-in: a minimal header per page, no site header or footer, as in the handoff.
export const dynamic = 'force-dynamic';

export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <div className="raku">
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
