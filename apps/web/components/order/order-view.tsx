'use client';

import type { Order } from '@mvp/shared';
import Link from 'next/link';
import { useState } from 'react';
import { formatDayTime, formatDeadline, formatIdr, formatTime } from '../../lib/format';
import { METHOD_LABEL } from '../../lib/order-status';
import { CopyButton } from '../copy-button';

const TITLES = {
  pending_payment: 'Menunggu pembayaran.',
  paid: 'Sedang dikemas.',
  shipped: 'Sedang dikirim.',
  completed: 'Pesanan selesai.',
  cancelled: 'Pesanan dibatalkan.',
  expired: 'Waktu bayar habis.',
} as const;
const optionLabel = (o: string) => (/^\d+$/.test(o) ? `EU ${o}` : o);

// One Order, as in the handoff's order page. Decision 17: the timeline is Dibayar, Dikemas, Dikirim, Sampai from the Order's own
// dates (no courier tracking events and no estimate). `onReceived` is given only when the visitor may act on the Order (a session).
export function OrderView({ order, back, onReceived }: { order: Order; back: { href: string; label: string }; onReceived?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const { status, shipment, address } = order;
  const packed = status === 'paid' || status === 'shipped' || status === 'completed';
  const method = order.paymentMethod ? METHOD_LABEL[order.paymentMethod] : null;

  return (
    <div className="pg-order">
      <main className="wrap od">
        <div className="full">
          <Link className="back" href={back.href}>
            <i className="ti ti-arrow-left" aria-hidden="true" />
            {back.label}
          </Link>
          <div className="od-head">
            <h1>{TITLES[status]}</h1>
            <div className="meta">
              <span>{order.number}</span>
              <CopyButton value={order.number} label="Salin nomor pesanan" small />
              <span aria-hidden="true">·</span>
              <span>Dipesan {formatDayTime(order.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="col">
          {status === 'pending_payment' && (
            <section className="box" aria-labelledby="pay-title" style={{ paddingTop: 'var(--space-lg)' }}>
              <h2 id="pay-title">Pembayaran</h2>
              <div className="track">
                <div className="row-kv">
                  <span className="muted">Total bayar</span>
                  <b>{formatIdr(order.total)}</b>
                </div>
                {order.payBefore && (
                  <div className="row-kv">
                    <span className="muted">Bayar sebelum</span>
                    <b>{formatDeadline(order.payBefore)}</b>
                  </div>
                )}
              </div>
              <Link className="btn btn-primary" href={`/pembayaran/${order.id}`}>
                Bayar sekarang
              </Link>
            </section>
          )}
          {packed && (
            <section className="box" aria-labelledby="track-title" style={{ paddingTop: 'var(--space-lg)' }}>
              <h2 id="track-title">Pengiriman</h2>
              {shipment && (
                <div className="track">
                  <div className="row-kv">
                    <span className="muted">Kurir</span>
                    <b>{shipment.courier}</b>
                  </div>
                  <div className="row-kv">
                    <span className="muted">Nomor resi</span>
                    <b>
                      {shipment.trackingNumber} <CopyButton value={shipment.trackingNumber} label="Salin nomor resi" small />
                    </b>
                  </div>
                </div>
              )}
              <ol className="tl" aria-label="Status pesanan">
                <li className="done">
                  <span className="dot" />
                  <b>Dibayar</b>
                  {order.paidAt && (
                    <div className="caption">
                      {formatTime(order.paidAt)}
                      {method && ` · ${method}`}
                    </div>
                  )}
                </li>
                <li className={status === 'paid' ? 'now' : 'done'}>
                  <span className="dot" />
                  <b>Dikemas</b>
                </li>
                <li className={status === 'shipped' ? 'now' : status === 'completed' ? 'done' : undefined}>
                  <span className="dot" />
                  <b className={status === 'paid' ? 'muted' : undefined}>Dikirim</b>
                  {shipment && (
                    <div className="caption">
                      {formatTime(shipment.shippedAt)} · Diserahkan ke {shipment.courier}
                    </div>
                  )}
                </li>
                <li className={status === 'completed' ? 'done' : undefined}>
                  <span className="dot" />
                  <b className={status === 'completed' ? undefined : 'muted'}>Sampai</b>
                </li>
              </ol>
              <div className="track">
              {shipment && (
                <a className="btn btn-secondary" href="#">
                  Lacak di situs {shipment.courier} <i className="ti ti-external-link" aria-hidden="true" />
                </a>
              )}
              {status === 'shipped' && onReceived && (
                <button
                  className="btn btn-primary"
                  style={{ justifyContent: 'center' }}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onReceived();
                    setBusy(false);
                  }}
                >
                  Pesanan diterima
                </button>
              )}
              </div>
            </section>
          )}
          {(status === 'cancelled' || status === 'expired') && (
            <section className="box" aria-labelledby="ended-title" style={{ paddingTop: 'var(--space-lg)' }}>
              <h2 id="ended-title">Status</h2>
              <p className="muted" style={{ margin: 0, fontSize: 'var(--text-small)' }}>
                {status === 'expired' ? 'Pesanan ini tidak dibayar sebelum batas waktu, jadi dibatalkan otomatis.' : 'Pesanan ini dibatalkan.'} Stok sudah dilepas dan tidak ada yang ditagihkan.
              </p>
            </section>
          )}
          <section className="box" aria-labelledby="addr-title">
            <h2 id="addr-title">Dikirim ke</h2>
            <div className="info">
              <b>{address.recipientName}</b>
              <span>{address.phone}</span>
              <span>{[address.line1, address.line2, address.district, address.city, `${address.region} ${address.postalCode}`].filter(Boolean).join(', ')}</span>
              {address.note && <span>Catatan: {address.note}</span>}
            </div>
          </section>
        </div>

        <div className="col">
          <section className="box" aria-labelledby="items-title">
            <h2 id="items-title">Barang</h2>
            <div className="items">
              {order.items.map((item) => (
                <div className="item" key={item.variantId}>
                  <div className="thumb">{item.image && <img src={item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>
                  <div>
                    <div style={{ fontSize: 'var(--text-small)' }}>{item.productName}</div>
                    <div className="caption">{[...item.options.map(optionLabel), `${item.quantity} pasang`].join(' · ')}</div>
                  </div>
                  <div style={{ fontSize: 'var(--text-small)', fontWeight: 'var(--weight-medium)' }}>{formatIdr(item.lineTotal)}</div>
                </div>
              ))}
            </div>
            <div className="lines">
              <div>
                <span>Subtotal</span>
                <span>{formatIdr(order.subtotal)}</span>
              </div>
              <div>
                <span>Ongkir</span>
                <span>{formatIdr(order.shippingFee)}</span>
              </div>
              <div className="grand">
                <span>Total</span>
                <span>{formatIdr(order.total)}</span>
              </div>
            </div>
            {packed && (
              <div className="info">
                <span className="paid">
                  <i className="ti ti-circle-check" aria-hidden="true" />
                  Lunas{method && ` via ${method}`}
                  {order.paidAt && ` · ${formatTime(order.paidAt)}`}
                </span>
              </div>
            )}
          </section>
          <section className="help-box" aria-labelledby="help-title">
            <b id="help-title">Ada masalah dengan pesanan?</b>
            {/* DRAFT: tukar ukuran 7 hari belum dikonfirmasi */}
            <span className="muted">Ukuran nggak pas? Tukar dalam 7 hari setelah sampai, kondisi baru dan box lengkap.</span>
            <div className="row">
              <a className="btn btn-secondary btn-sm" href="#">
                <i className="ti ti-brand-whatsapp" aria-hidden="true" />
                Chat kami
              </a>
              <Link className="btn btn-text" href="/help#tukar" style={{ fontSize: 'var(--text-small)', textDecoration: 'underline' }}>
                Cara tukar ukuran
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
