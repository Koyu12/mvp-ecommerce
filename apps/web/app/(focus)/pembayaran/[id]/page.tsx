'use client';

import type { Order } from '@mvp/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CopyButton } from '../../../../components/copy-button';
import { api } from '../../../../lib/api';
import { authClient } from '../../../../lib/auth-client';
import { formatDeadline, formatIdr, formatTime } from '../../../../lib/format';
import { METHOD_LABEL } from '../../../../lib/order-status';
import { reorder } from '../../../../lib/reorder';
import { useOrder } from '../../../../lib/use-order';
import '../../../../styles/pages/payment.css';

const POLL_MS = 8000;

// The payment status page. Pending: the deadline and "Bayar sekarang", which opens Midtrans Snap (decision 5: no QRIS code or
// VA number on our page). Paid: thanks. Cancelled or expired: try again. It follows the Order's status, so it refreshes itself.
export default function PaymentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const session = authClient.useSession();
  const guest = !!session.data?.user.isAnonymous;
  const { order, state, reload } = useOrder(id);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pending = order?.status === 'pending_payment';
  // The webhook moves the Order on, so a pending page asks again now and then while the tab is open.
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => !document.hidden && void reload(), POLL_MS);
    return () => clearInterval(timer);
  }, [pending, reload]);

  const pay = async () => {
    setBusy(true);
    setError(null);
    const r = await api<Order>(`/orders/${id}/pay`, 'POST');
    if (r.data?.paymentUrl) {
      window.location.href = r.data.paymentUrl;
      return;
    }
    setError(r.error?.message ?? 'Pembayaran belum bisa dimulai. Coba lagi.');
    setBusy(false);
  };
  const check = async () => {
    setBusy(true);
    setChecked(false);
    await reload();
    setChecked(true);
    setBusy(false);
  };
  const retry = async () => {
    setBusy(true);
    if (order) await reorder(order);
    router.push('/checkout');
  };

  const view = !order ? null : pending ? 'pending' : order.status === 'cancelled' || order.status === 'expired' ? 'failed' : 'success';
  const first = order?.address.recipientName.split(' ')[0];
  const ship = order?.address;

  return (
    <div className="pg-payment">
      <header className="wrap co-header">
        <Link href="/" aria-label="Raku, beranda">
          <img src="/logo/logo-wordmark.svg" alt="" height={24} />
        </Link>
      </header>
      <main className="wrap paystat">
        <div>
          {state === 'loading' && (
            <section className="state" aria-busy="true" style={{ padding: 0 }}>
              <div className="icon wait">
                <i className="ti ti-clock" aria-hidden="true" />
              </div>
              <div className="skel" style={{ width: '60%', height: 32 }} />
              <div className="skel" style={{ width: '80%' }} />
            </section>
          )}
          {state === 'missing' && (
            <section className="state" style={{ padding: 0 }}>
              <div className="icon bad">
                <i className="ti ti-search" aria-hidden="true" />
              </div>
              <div>
                <h1>Pesanan tidak ketemu.</h1>
                <p className="sub">Pesanan ini tidak ada di sesi ini. Masuk ke akunmu, atau cek pesanan pakai nomor pesanan dan email.</p>
              </div>
              <div className="actions">
                <Link className="btn btn-primary" href="/masuk">
                  Masuk
                </Link>
                <Link className="btn btn-secondary" href="/cek-pesanan">
                  Cek pesanan
                </Link>
              </div>
            </section>
          )}

          {view === 'pending' && order && (
            <section className="state" aria-labelledby="pending-title" style={{ padding: 0 }}>
              <div className="icon wait">
                <i className="ti ti-clock" aria-hidden="true" />
              </div>
              <div>
                <h1 id="pending-title">Tinggal bayar.</h1>
                <p className="sub">
                  Selesaikan pembayaran sebelum <b>{order.payBefore ? formatDeadline(order.payBefore) : '24 jam setelah pesan'}</b>. Lewat dari itu, pesanan otomatis dibatalkan.
                </p>
              </div>
              {/* Drift (decision 5): Midtrans Snap takes the payment, so this box has the total and the Snap button instead of a QR or VA number. */}
              <div className="box">
                <div className="kv">
                  <span className="k">Total bayar</span>
                  <span className="v big-num">{formatIdr(order.total)}</span>
                </div>
                {order.paymentMethod && (
                  <>
                    <hr />
                    <div className="kv">
                      <span className="k">Metode</span>
                      <span className="v">{METHOD_LABEL[order.paymentMethod]}</span>
                    </div>
                  </>
                )}
                <button className="btn btn-primary" style={{ justifyContent: 'center' }} disabled={busy} onClick={pay}>
                  Bayar sekarang
                </button>
              </div>
              {error && (
                <p className="alert error" role="alert">
                  <i className="ti ti-alert-circle" aria-hidden="true" />
                  {error}
                </p>
              )}
              <div className="actions">
                <button className="btn btn-secondary" disabled={busy} onClick={check}>
                  Cek status pembayaran
                </button>
              </div>
              {checked && (
                <p className="alert info" role="status">
                  <i className="ti ti-info-circle" aria-hidden="true" />
                  Belum ada pembayaran masuk. Status diperbarui otomatis setelah kamu bayar.
                </p>
              )}
            </section>
          )}

          {view === 'success' && order && (
            <section className="state" aria-labelledby="success-title" style={{ padding: 0 }}>
              <div className="icon ok">
                <i className="ti ti-check" aria-hidden="true" />
              </div>
              <div>
                <h1 id="success-title">Pembayaran diterima.</h1>
                <p className="sub">
                  Terima kasih, {first}. Pesanan <b>{order.number}</b> sedang kami siapkan. Detail dan update dikirim ke <b>{order.contact.email}</b> dan WhatsApp kamu.
                </p>
              </div>
              <div className="box">
                <ol className="tl" aria-label="Status pesanan">
                  <li className="done">
                    <span className="dot" />
                    <b>Dibayar</b>
                    {order.paidAt && <div className="caption">{formatTime(order.paidAt)}</div>}
                  </li>
                  <li className="now">
                    <span className="dot" />
                    <b>Dikemas</b>
                    {/* DRAFT: kirim di hari yang sama sebelum 15:00 belum dikonfirmasi */}
                    <div className="caption">Dikirim hari ini kalau dibayar sebelum 15:00</div>
                  </li>
                </ol>
              </div>
              <div className="actions">
                <Link className="btn btn-primary" href={`/pesanan/${order.id}`}>
                  Lihat pesanan
                </Link>
                <Link className="btn btn-secondary" href="/">
                  Lanjut belanja
                </Link>
              </div>
              {guest && (
                <div className="account">
                  <b>Simpan pesanan ini ke akun?</b>
                  <span className="help-line">Buat password, dan kamu bisa lacak pesanan kapan saja tanpa nomor pesanan.</span>
                  <Link className="btn btn-text" href="/masuk?mode=daftar" style={{ justifySelf: 'start', textDecoration: 'underline' }}>
                    Buat akun
                  </Link>
                </div>
              )}
            </section>
          )}

          {view === 'failed' && order && (
            <section className="state" aria-labelledby="failed-title" style={{ padding: 0 }}>
              <div className="icon bad">
                <i className="ti ti-x" aria-hidden="true" />
              </div>
              <div>
                <h1 id="failed-title">Pembayaran gagal.</h1>
                {/* Drift (decision 6): the order is held 24 hours, not the design's 1 hour, and an ended order cannot be paid again. */}
                <p className="sub">Uang kamu nggak terpotong. Bisa karena waktu bayar habis atau pesanan dibatalkan. Isi keranjang dikembalikan kalau kamu coba lagi.</p>
              </div>
              <div className="actions">
                <button className="btn btn-primary" disabled={busy} onClick={retry}>
                  Coba lagi
                </button>
                <Link className="btn btn-secondary" href="/katalog/semua">
                  Lanjut belanja
                </Link>
              </div>
              <p className="help-line">
                Masih gagal?{' '}
                <a href="#">
                  <i className="ti ti-brand-whatsapp" aria-hidden="true" /> Chat kami di WhatsApp
                </a>
                , sebutkan nomor pesanan <b style={{ color: 'var(--text-primary)', fontWeight: 'var(--weight-medium)' }}>{order.number}</b>.
              </p>
            </section>
          )}
        </div>

        {order && ship && (
          <aside className="side" aria-label="Ringkasan pesanan">
            <div className="summary-card">
              <div className="kv">
                <h2>Pesanan {order.number}</h2>
                <CopyButton value={order.number} label="Salin nomor pesanan" />
              </div>
              {order.items.map((item) => (
                <div className="item" key={item.variantId}>
                  <div className="thumb">{item.image && <img src={item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>
                  <div>
                    <div style={{ fontSize: 'var(--text-small)' }}>{item.productName}</div>
                    <div className="caption">
                      {[...item.options.map((o) => (/^\d+$/.test(o) ? `EU ${o}` : o)), `${item.quantity} pasang`].join(' · ')}
                    </div>
                  </div>
                  <div style={{ fontSize: 'var(--text-small)', fontWeight: 'var(--weight-medium)' }}>{formatIdr(item.lineTotal)}</div>
                </div>
              ))}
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
              <div className="ship">
                <b>Dikirim ke</b>
                <span>
                  {ship.recipientName} · {ship.phone}
                </span>
                <span>{[ship.line1, ship.district, ship.city, `${ship.region} ${ship.postalCode}`].filter(Boolean).join(', ')}</span>
              </div>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}
