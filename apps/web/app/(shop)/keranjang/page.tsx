'use client';

import { MAX_CART_QUANTITY } from '@mvp/shared';
import Link from 'next/link';
import { useEffect } from 'react';
import { useCart } from '../../../components/cart-provider';
import { formatIdr } from '../../../lib/format';
import '../../../styles/pages/cart.css';

// The Cart page: the same Cart as the drawer, with the states the API reports on every line.
export default function CartPage() {
  const { cart, loaded, refresh, setQuantity, remove } = useCart();
  // Prices and Stock are read live, so the page asks again when it opens.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const items = cart?.items ?? [];
  const buyable = items.filter((i) => i.availability !== 'archived' && i.availability !== 'out_of_stock');
  const pairs = buyable.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="pg-cart">
      <main className="wrap cart-page">
        <h1>Keranjang.</h1>
        {!loaded ? (
          <div className="cart-grid" aria-busy="true">
            <div className="cart-list">
              {[0, 1].map((i) => (
                <div className="cart-row" key={i}>
                  <div className="photo" />
                  <div className="info-col">
                    <div className="skel" style={{ width: '40%' }} />
                    <div className="skel" style={{ width: '25%' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="empty">
            <p style={{ margin: 0 }}>Keranjang masih kosong.</p>
            <Link className="btn btn-primary" href="/katalog/semua" style={{ textDecoration: 'none' }}>
              Lihat koleksi
            </Link>
          </div>
        ) : (
          <div className="cart-grid">
            <div className="cart-list">
              {items.map((line) => {
                const gone = line.availability === 'archived' || line.availability === 'out_of_stock';
                const max = Math.min(line.stock, MAX_CART_QUANTITY);
                return (
                  <div className={`cart-row${gone ? ' is-gone' : ''}`} key={line.variantId}>
                    <Link className="photo" href={`/produk/${line.productSlug}`} aria-hidden="true" tabIndex={-1}>
                      {line.image ? <img src={line.image} alt="" /> : 'foto'}
                    </Link>
                    <div className="info-col">
                      <div className="head">
                        <Link className="name" href={`/produk/${line.productSlug}`}>
                          {line.productName}
                        </Link>
                        <div className="price-col">
                          <span className="line-price">{formatIdr(line.lineTotal)}</span>
                          <span className="each">{formatIdr(line.unitPrice)} / pasang</span>
                        </div>
                      </div>
                      <div className="caption" style={{ fontSize: 'var(--text-small)' }}>
                        {[line.category.name, ...line.options.map((o) => (/^\d+$/.test(o) ? `EU ${o}` : o))].join(' · ')}
                      </div>
                      {line.availability === 'archived' && <p className="bad">Sudah tidak dijual. Hapus dari keranjang.</p>}
                      {line.availability === 'out_of_stock' && <p className="bad">Habis.</p>}
                      {line.availability === 'low_stock' && <p className="bad">Stok tinggal {line.stock}.</p>}
                      {line.priceChanged && !gone && (
                        <p className="bad">Harga berubah dari {formatIdr(line.addedPrice)} sejak kamu menambahkannya.</p>
                      )}
                      <div className="acts">
                        <div className="qty">
                          <button aria-label="Kurangi" disabled={line.quantity <= 1 || line.availability === 'archived'} onClick={() => setQuantity(line.variantId, line.quantity - 1)}>
                            −
                          </button>
                          <span>{line.quantity}</span>
                          <button aria-label="Tambah" disabled={gone || line.quantity >= max} onClick={() => setQuantity(line.variantId, line.quantity + 1)}>
                            +
                          </button>
                        </div>
                        <button className="remove" onClick={() => remove(line.variantId)}>
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <aside className="sum" aria-label="Ringkasan">
              <h2>Ringkasan</h2>
              <div className="lines">
                <div>
                  <span>Subtotal ({pairs} pasang)</span>
                  <span>{formatIdr(cart?.subtotal ?? 0)}</span>
                </div>
                <div>
                  <span>Ongkir</span>
                  <span className="later">Dihitung saat checkout</span>
                </div>
                <div className="grand">
                  <span>Total</span>
                  <span>{formatIdr(cart?.subtotal ?? 0)}</span>
                </div>
              </div>
              {buyable.length > 0 ? (
                <Link className="btn btn-primary btn-block" href="/checkout">
                  Checkout
                </Link>
              ) : (
                <button className="btn btn-primary btn-block" disabled>
                  Checkout
                </button>
              )}
              <Link className="btn btn-secondary" href="/katalog/semua" style={{ justifySelf: 'center' }}>
                Lanjut belanja
              </Link>
              {/* DRAFT: tukar ukuran 7 hari belum dikonfirmasi */}
              <div className="assure">
                <span>
                  <i className="ti ti-arrows-exchange" aria-hidden="true" /> Tukar ukuran 7 hari
                </span>
                <span>
                  <i className="ti ti-lock" aria-hidden="true" /> Pembayaran aman lewat Midtrans
                </span>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
