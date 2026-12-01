import Link from 'next/link';
import type { ReactNode } from 'react';
import '../../styles/pages/auth.css';

// The sign-in shell of the handoff: a minimal header, a photo panel (desktop) and the form. Shared by /masuk, /verify, /forgot-password and /reset-password.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="pg-auth">
      <header className="wrap co-header">
        <Link className="back" href="/">
          <i className="ti ti-arrow-left" aria-hidden="true" />
          Kembali
        </Link>
        <Link href="/" aria-label="Raku, beranda">
          <img src="/logo/logo-wordmark.svg" alt="" height={24} />
        </Link>
        <span className="spacer" />
      </header>
      <div className="auth">
        <div className="auth-img" aria-hidden="true">
          <span className="ph">foto lifestyle</span>
          <blockquote>
            Pilih pas.
            <br />
            Jalan santai.
          </blockquote>
        </div>
        <main className="auth-main">{children}</main>
      </div>
    </div>
  );
}
