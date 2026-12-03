'use client';

import { MAX_CART_QUANTITY } from '@mvp/shared';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { formatIdr } from '../lib/format';
import { useCart } from './cart-provider';

// Right drawer on desktop, bottom sheet on mobile. Closes on the scrim, Esc and the close button; focus stays inside while open.
export function CartDrawer() {
  const { cart, count, open, setOpen, setQuantity, remove } = useCart();
  const root = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setOpen(false);
      if (e.key !== 'Tab') return;
      const focusable = [...(root.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]') ?? [])];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      opener?.focus();
    };
  }, [open, setOpen]);

  const items = cart?.items ?? [];
  return (
    <div className="cart" hidden={!open} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="drawer" ref={root} role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b id="cart-title" style={{ fontWeight: 'var(--weight-medium)' }}>
            Keranjang ({count})
          </b>
          <button className="btn btn-text" ref={closeButton} aria-label="Tutup keranjang" onClick={close}>
            <i className="ti ti-x" style={{ fontSize: 20 }} aria-hidden="true" />
          </button>
        </div>
        {items.length === 0 ? (
          <>
            <p style={{ margin: 0 }}>Keranjang masih kosong.</p>
            <Link className="btn btn-primary btn-block" href="/katalog/semua" style={{ textDecoration: 'none' }} onClick={close}>
              Lihat koleksi
            </Link>
          </>
        ) : (
          <>
            {items.map((line) => {
              const atMax = line.quantity >= Math.min(line.stock, MAX_CART_QUANTITY);
              const gone = line.availability === 'out_of_stock' || line.availability === 'archived';
              return (
                <div className="item" key={line.variantId}>
                  <div className="thumb">{line.image && <img src={line.image} alt="" />}</div>
                  <div>
                    <Link href={`/produk/${line.productSlug}`} style={{ fontSize: 'var(--text-small)', textDecoration: 'none' }} onClick={close}>
                      {line.productName}
                    </Link>
                    <div className="caption">
                      {[line.category.name, ...line.options.map((o) => (/^\d+$/.test(o) ? `EU ${o}` : o))].join(' · ')}
                    </div>
                    <div className="qty">
                      {line.quantity === 1 ? (
                        <button aria-label="Hapus" onClick={() => remove(line.variantId)}>
                          <i className="ti ti-trash" aria-hidden="true" />
                        </button>
                      ) : (
                        <button aria-label="Kurangi" onClick={() => setQuantity(line.variantId, line.quantity - 1)}>
                          −
                        </button>
                      )}
                      <span>{line.quantity}</span>
                      <button aria-label="Tambah" disabled={atMax} onClick={() => setQuantity(line.variantId, line.quantity + 1)}>
                        +
                      </button>
                    </div>
                    {gone ? <div className="caption">Habis</div> : atMax && <div className="caption">Stok tinggal {line.stock}.</div>}
                  </div>
                  <div style={{ fontSize: 'var(--text-small)', fontWeight: 'var(--weight-medium)' }}>{formatIdr(line.lineTotal)}</div>
                </div>
              );
            })}
            <div className="total">
              <span>Subtotal</span>
              <b style={{ fontWeight: 'var(--weight-medium)' }}>{formatIdr(cart?.subtotal ?? 0)}</b>
            </div>
            <span className="caption">Ongkir dihitung saat checkout.</span>
            <Link className="btn btn-primary btn-block" href="/checkout" style={{ textDecoration: 'none' }} onClick={close}>
              Checkout
            </Link>
          </>
        )}
        <button className="btn btn-text" style={{ justifySelf: 'center' }} onClick={close}>
          Lanjut belanja
        </button>
      </div>
    </div>
  );
}
