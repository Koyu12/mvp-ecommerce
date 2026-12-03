import type { CategoryRef } from '@mvp/shared';
import Link from 'next/link';
import { AdminLink } from './admin-link';

export function Footer({ lines }: { lines: CategoryRef[] }) {
  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <div className="stack" style={{ gap: 'var(--space-md)', alignContent: 'start' }}>
            <img src="/logo/logo-wordmark.svg" alt="Raku" height={32} style={{ justifySelf: 'start' }} />
            <p className="muted" style={{ margin: 0, maxWidth: '32ch' }}>
              Pilih pas. Jalan santai.
            </p>
            <div className="pay" aria-label="Metode pembayaran">
              <span>QRIS</span>
              <span>GoPay</span>
              <span>OVO</span>
              <span>DANA</span>
              <span>ShopeePay</span>
              <span>Virtual Account</span>
              <span>Kartu</span>
            </div>
          </div>
          <div>
            <h3>Belanja</h3>
            <ul>
              {lines.map((line) => (
                <li key={line.slug}>
                  <Link href={`/katalog/${line.slug}`}>{line.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Bantuan</h3>
            <ul>
              <li>
                <Link href="/cek-pesanan">Cek pesanan</Link>
              </li>
              <li>
                <Link href="/help#ukuran">Panduan ukuran</Link>
              </li>
              <li>
                <Link href="/help#pengiriman">Pengiriman</Link>
              </li>
              <li>
                <Link href="/help#tukar">Tukar ukuran</Link>
              </li>
              <li>
                <Link href="/help#faq">FAQ</Link>
              </li>
            </ul>
          </div>
          <div>
            <h3>Hubungi</h3>
            <ul>
              <li>
                <a href="#">
                  <i className="ti ti-brand-whatsapp" aria-hidden="true" /> WhatsApp
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="ti ti-brand-instagram" aria-hidden="true" /> Instagram
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="ti ti-mail" aria-hidden="true" /> Email
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="legal caption">
          <span>© 2026 Raku</span>
          <span>
            <AdminLink />
            <Link href="/privasi">Privasi</Link> · <Link href="/syarat">Syarat</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
