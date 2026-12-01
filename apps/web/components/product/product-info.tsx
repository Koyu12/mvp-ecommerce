'use client';

import type { StorefrontProduct } from '@mvp/shared';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { formatIdr } from '../../lib/format';
import { useCart } from '../cart-provider';
import { SizePicker } from '../size-picker';

const SIZE_TYPE = 'Ukuran (EU)';

// "Label: value" lines become a definition list; any other line stays plain text.
function Specs({ text }: { text: string }) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const rows = lines.map((line) => /^([^:]{1,40}):\s*(.+)$/.exec(line));
  if (rows.some((row) => !row)) return <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{text}</p>;
  return (
    <dl>
      {rows.map((row, i) => (
        <div key={lines[i]} style={{ display: 'contents' }}>
          <dt>{row![1]}</dt>
          <dd>{row![2]}</dd>
        </div>
      ))}
    </dl>
  );
}

// The right column: Line, name, price, size picker, add to cart, delivery facts and the accordion; plus the mobile buy bar.
export function ProductInfo({ product }: { product: StorefrontProduct }) {
  const { add } = useCart();
  const sizeLabelId = useId();
  const guide = useRef<HTMLDialogElement>(null);
  const [size, setSize] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Sizes come from the "Ukuran (EU)" Option type. A Product without it has no picker and is bought as its first Variant in stock.
  // shortcut: other Option types (colour) are not designed; a size resolves to its first Variant in stock. Revisit when a Product has a second Option type.
  const sizeType = product.optionTypes.find((t) => t.name === SIZE_TYPE);
  const sizes = (sizeType?.values ?? [])
    .map((v) => ({ value: v.value, variants: product.variants.filter((variant) => variant.optionValueIds.includes(v.id)) }))
    .sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }))
    .map(({ value, variants }) => ({ value, variants, inStock: variants.some((v) => v.stock > 0) }));
  const inStockVariants = (size === null ? product.variants : (sizes.find((s) => s.value === size)?.variants ?? [])).filter((v) => v.stock > 0);
  const variant = sizeType ? (size === null ? undefined : inStockVariants[0]) : product.variants.find((v) => v.stock > 0);
  const soldOut = !product.variants.some((v) => v.stock > 0);
  const price = variant?.effectivePrice ?? Math.min(...product.variants.map((v) => v.effectivePrice));
  const stock = variant ? inStockVariants.reduce((n, v) => n + v.stock, 0) : 0;

  const onAdd = async () => {
    setAddError(null);
    if (sizeType && !variant) {
      setSizeError(true);
      const sizesEl = document.getElementById('sizes');
      sizesEl?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      sizesEl?.querySelector<HTMLButtonElement>('.size:not([disabled])')?.focus({ preventScroll: true });
      return;
    }
    if (!variant) return;
    setPending(true);
    setAddError(await add(variant.id));
    setPending(false);
  };
  const addLabel = soldOut ? 'Habis' : pending ? <i className="ti ti-loader-2 spin" aria-hidden="true" /> : 'Tambah ke keranjang';

  return (
    <div className="info">
      <div>
        <Link className="brand" href={`/katalog/${product.category.slug}`}>
          {product.category.name}
        </Link>
        <h1>{product.name}</h1>
        <div className="price">{formatIdr(price)}</div>
      </div>
      {/* DRAFT: klaim "rancangan sendiri, dibuat di Indonesia" belum dikonfirmasi */}
      <div className="orig">
        <i className="ti ti-circle-check" aria-hidden="true" />
        Rancangan sendiri · dibuat di Indonesia
      </div>

      <div>
        {sizeType && (
          <>
            <div className="size-head">
              <span id={sizeLabelId}>{SIZE_TYPE}</span>
              <button type="button" className="btn btn-text" style={{ fontSize: 'var(--text-small)', textDecoration: 'underline' }} onClick={() => guide.current?.showModal()}>
                Panduan ukuran
              </button>
            </div>
            <SizePicker
              labelId={sizeLabelId}
              describedBy="size-error"
              sizes={sizes}
              value={size}
              error={sizeError}
              onChange={(value) => {
                setSize(value);
                setSizeError(false);
                setAddError(null);
              }}
            />
            {sizeError && (
              <p className="alert error" id="size-error">
                <i className="ti ti-alert-circle" aria-hidden="true" />
                Pilih ukuran dulu.
              </p>
            )}
            <p className="caption stock" aria-live="polite">
              {variant ? (stock <= 2 ? `Stok tinggal ${stock}.` : 'Stok tersedia.') : 'Ragu di antara dua ukuran? Lihat panduan ukuran.'}
            </p>
          </>
        )}
        {addError && (
          <p className="alert error" role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" />
            {addError}
          </p>
        )}
      </div>

      <div className="buy-inline">
        <button className="btn btn-primary btn-block" disabled={soldOut} aria-busy={pending} onClick={onAdd}>
          {addLabel}
        </button>
      </div>

      {/* Drift (issue #25, decision 3): one flat Shipping fee, no courier and no delivery estimate, so the ETA line and "Ubah lokasi" are gone. */}
      <div className="facts">
        <div>
          <i className="ti ti-truck" aria-hidden="true" />
          <span>
            <b>Ongkir flat</b>
            <span className="muted">Dihitung saat checkout.</span>
          </span>
        </div>
        {/* DRAFT: tukar ukuran 7 hari belum dikonfirmasi */}
        <div>
          <i className="ti ti-arrows-exchange" aria-hidden="true" />
          <span>
            <b>Tukar ukuran 7 hari</b>
            <span className="muted">Kondisi baru, box lengkap.</span>
          </span>
        </div>
      </div>

      <div>
        <details open>
          <summary>Deskripsi</summary>
          <div>
            <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{product.description}</p>
          </div>
        </details>
        {product.specs && (
          <details>
            <summary>Spesifikasi</summary>
            <div>
              <Specs text={product.specs} />
            </div>
          </details>
        )}
        <details>
          <summary>Pengiriman &amp; tukar ukuran</summary>
          <div>
            {/* DRAFT: kirim di hari yang sama sebelum 15:00 dan tukar ukuran 7 hari belum dikonfirmasi. The courier list is dropped (flat Shipping fee). */}
            <p style={{ margin: 0 }}>
              Dikirim dari Jakarta di hari yang sama untuk pesanan sebelum 15:00. Ongkir flat, dihitung saat checkout. Ukuran nggak pas? Tukar dalam 7 hari, kondisi baru dan
              box lengkap.
            </p>
          </div>
        </details>
      </div>

      <div className="buybar">
        <div className="p">
          <span>{size ? `EU ${size}` : 'Pilih ukuran'}</span>
          <b>{formatIdr(price)}</b>
        </div>
        <button className="btn btn-primary" disabled={soldOut} aria-busy={pending} onClick={onAdd}>
          {addLabel}
        </button>
      </div>

      <dialog ref={guide} aria-labelledby="guide-title" onClick={(e) => e.target === e.currentTarget && guide.current?.close()}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 id="guide-title" style={{ fontSize: 'var(--text-h3)', fontFamily: 'var(--font-body)', fontWeight: 'var(--weight-medium)', margin: 0 }}>
            Panduan ukuran Raku
          </h2>
          <button className="btn btn-text" aria-label="Tutup" onClick={() => guide.current?.close()}>
            <i className="ti ti-x" style={{ fontSize: 20 }} aria-hidden="true" />
          </button>
        </div>
        {/* placeholder: tabel ukuran contoh, belum data sungguhan */}
        <table>
          <thead>
            <tr>
              <th>EU</th>
              <th>US (pria)</th>
              <th>UK</th>
              <th>Panjang kaki</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['39', '6', '6', '24,5 cm'],
              ['40', '7', '7', '25,5 cm'],
              ['41', '7,5', '7,5', '26 cm'],
              ['42', '8,5', '8,5', '27 cm'],
              ['43', '9,5', '9,5', '28 cm'],
              ['44', '10', '10', '28,5 cm'],
            ].map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ margin: 0 }}>
          Ukur dari tumit ke ujung jari terpanjang, sore hari. Kalau di antara dua ukuran, pilih yang lebih besar.
        </p>
      </dialog>
    </div>
  );
}
