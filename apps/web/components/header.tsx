'use client';

import type { CategoryRef } from '@mvp/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { authClient } from '../lib/auth-client';
import { useCart } from './cart-provider';

// Sticky header with the Shop mega menu (desktop) and the slide-in menu (mobile). On Home it floats over the hero
// and turns solid once the hero scrolls away.
export function Header({ lines }: { lines: CategoryRef[] }) {
  const pathname = usePathname();
  const over = pathname === '/' || pathname === '/story';
  const { count, setOpen: openCart } = useCart();
  const session = authClient.useSession();
  const account = session.data && !session.data.user.isAnonymous ? '/akun' : '/masuk';

  const [mega, setMega] = useState(false);
  const [hover, setHover] = useState(false);
  const [menu, setMenu] = useState(false);
  const [solid, setSolid] = useState(false);
  const shopItem = useRef<HTMLDivElement>(null);
  const shopButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasMenuOpen = useRef(false);

  // A page change closes both menus.
  useEffect(() => {
    setMega(false);
    setMenu(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (mega && !shopItem.current?.contains(e.target as Node)) setMega(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mega) {
        setMega(false);
        shopButton.current?.focus();
      }
      setMenu(false);
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [mega]);

  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : '';
    // Focus moves only when the menu actually opens or closes, not on first render.
    if (menu !== wasMenuOpen.current) (menu ? closeButton : menuButton).current?.focus();
    wasMenuOpen.current = menu;
  }, [menu]);

  useEffect(() => {
    const hero = document.querySelector('.hero');
    if (!over || !hero) return setSolid(false);
    const observer = new IntersectionObserver(([e]) => setSolid(!e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' });
    observer.observe(hero);
    return () => observer.disconnect();
  }, [over]);

  const header = ['header site-header', over && 'over', over && solid && 'solid', (mega || hover) && 'menu-open'].filter(Boolean).join(' ');

  return (
    <>
      <header className={header} id="hdr">
        <button className="menu" ref={menuButton} aria-label="Menu" onClick={() => setMenu(true)}>
          <i className="ti ti-menu-2" aria-hidden="true" />
        </button>
        <Link href="/" aria-label="Raku, beranda">
          <img src="/logo/logo-wordmark.svg" alt="" height={26} />
        </Link>
        <nav aria-label="Utama">
          <div
            className="nav-item has-mega"
            ref={shopItem}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
          >
            <button className="nav-link" ref={shopButton} aria-expanded={mega} aria-controls="mega-shop" onClick={() => setMega(!mega)}>
              Shop <i className="ti ti-chevron-down" aria-hidden="true" />
            </button>
            <div className={`mega${mega ? ' is-open' : ''}`} id="mega-shop">
              <div className="wrap mega-grid">
                <div>
                  <h3>Lini</h3>
                  <ul>
                    {lines.map((line) => (
                      <li key={line.slug}>
                        <Link href={`/katalog/${line.slug}`}>{line.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link className="mega-feature" href="/katalog/semua">
                  <b>Semua sepatu</b>
                  <span className="muted">
                    Lihat seluruh koleksi <i className="ti ti-arrow-right" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
          <div className="nav-item">
            <Link className="nav-link" href="/story" aria-current={pathname === "/story" ? "page" : undefined}>
              Our Story
            </Link>
          </div>
          <div className="nav-item">
            <Link className="nav-link" href="/help" aria-current={pathname === "/help" ? "page" : undefined}>
              Help
            </Link>
          </div>
        </nav>
        <div className="icons">
          <Link href="/cari" aria-label="Cari">
            <i className="ti ti-search" aria-hidden="true" />
          </Link>
          <Link href={account} className="acct" aria-label="Akun">
            <i className="ti ti-user" aria-hidden="true" />
          </Link>
          <a
            href="#"
            role="button"
            aria-label={`Keranjang, ${count} barang`}
            onClick={(e) => {
              e.preventDefault();
              openCart(true);
            }}
          >
            <i className="ti ti-shopping-bag" aria-hidden="true" />
            <span className="count">{count > 0 ? count : ''}</span>
          </a>
        </div>
      </header>

      <div className={`mnav${menu ? ' is-open' : ''}`} id="mnav" onClick={(e) => e.target === e.currentTarget && setMenu(false)}>
        <div className="mnav-panel" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mnav-head">
            <img src="/logo/logo-wordmark.svg" alt="Raku" height={24} />
            <button ref={closeButton} id="mnav-close" aria-label="Tutup menu" onClick={() => setMenu(false)}>
              <i className="ti ti-x" aria-hidden="true" />
            </button>
          </div>
          <details open>
            <summary>Shop</summary>
            <ul>
              {lines.map((line) => (
                <li key={line.slug}>
                  <Link href={`/katalog/${line.slug}`}>{line.name}</Link>
                </li>
              ))}
              <li>
                <Link className="big" href="/katalog/semua">
                  Semua sepatu
                </Link>
              </li>
            </ul>
          </details>
          <Link className="big" href="/story">
            Our Story
          </Link>
          <Link className="big" href="/help">
            Help
          </Link>
          <hr />
          <div className="sub">
            <Link href={account}>
              <i className="ti ti-user" aria-hidden="true" />
              Masuk / daftar
            </Link>
            <Link href="/cek-pesanan">
              <i className="ti ti-package" aria-hidden="true" />
              Cek pesanan
            </Link>
            <a href="#">
              <i className="ti ti-brand-whatsapp" aria-hidden="true" />
              Chat WhatsApp
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
