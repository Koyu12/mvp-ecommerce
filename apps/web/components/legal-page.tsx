import Link from 'next/link';
import type { ReactNode } from 'react';
import '../styles/pages/legal.css';

// A Legal page: a two-link nav, the title, the "draft" banner and its sections. The text is a structure to review with a lawyer.
export function LegalPage({ current, title, children }: { current: 'privasi' | 'syarat'; title: string; children: ReactNode }) {
  return (
    <div className="pg-legal">
      <main className="wrap legal-page">
        <nav className="legal-nav" aria-label="Legal">
          <Link href="/privasi" aria-current={current === 'privasi' ? 'page' : undefined}>
            Kebijakan privasi
          </Link>
          <Link href="/syarat" aria-current={current === 'syarat' ? 'page' : undefined}>
            Syarat &amp; ketentuan
          </Link>
        </nav>
        <article className="legal-body">
          <h1>{title}</h1>
          <p className="updated">
            Terakhir diperbarui: <span className="ph-text">[TANGGAL]</span>
          </p>
          <p className="draft">
            <i className="ti ti-info-circle" aria-hidden="true" />
            Draf struktur. Isi akhir perlu ditinjau ahli hukum sebelum rilis.
          </p>
          {children}
        </article>
      </main>
    </div>
  );
}

export const Placeholder = ({ children }: { children: ReactNode }) => <span className="ph-text">[{children}]</span>;
