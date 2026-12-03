'use client';

import type { Order } from '@mvp/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { Field } from '../../../components/field';
import { OrderView } from '../../../components/order/order-view';
import { api } from '../../../lib/api';
import '../../../styles/pages/order.css';
import '../../../styles/pages/track.css';

// Track order (ADR 0005): the Order number plus the contact email or phone finds an Order without signing in.
function Track() {
  const params = useSearchParams();
  const [number, setNumber] = useState(params.get('number') ?? '');
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [pending, setPending] = useState(false);

  // "Cek pesanan lain" links back here with a new query, which clears the result.
  const query = params.toString();
  useEffect(() => setOrder(null), [query]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFailed(null);
    const found = { number: number.trim() ? '' : 'Isi nomor pesanan.', contact: contact.trim() ? '' : 'Isi email atau nomor HP.' };
    setErrors(found);
    if (found.number || found.contact) return;
    setPending(true);
    const r = await api<Order>('/orders/track', 'POST', { number: number.trim(), contact: contact.trim() });
    setPending(false);
    if (r.data) return setOrder(r.data);
    setFailed(
      r.error.status === 429
        ? 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
        : r.error.status === 404
          ? 'Pesanan nggak ketemu. Cek lagi nomor pesanan dan email atau nomor HP-nya.'
          : (r.error.message ?? 'Belum bisa cek pesanan. Coba lagi.'),
    );
  };

  if (order) return <OrderView order={order} back={{ href: `/cek-pesanan?baru=${Date.now()}`, label: 'Cek pesanan lain' }} />;
  return (
    <div className="pg-track">
      <main className="wrap track-page">
        <div>
          <h1>Cek pesanan.</h1>
          <p className="lead">Belanja tanpa akun? Masukkan nomor pesanan dan email atau nomor HP yang kamu pakai saat checkout.</p>
          <form className="track-form" noValidate onSubmit={submit}>
            <Field label="Nomor pesanan" id="t-number" placeholder="RK-261127-0042" helper="Ada di email konfirmasi, diawali RK-." value={number} error={errors.number} onChange={(e) => (setNumber(e.target.value), setErrors({ ...errors, number: '' }))} />
            <Field label="Email atau nomor HP" id="t-contact" placeholder="nama@email.com atau 0812..." autoComplete="email" value={contact} error={errors.contact} onChange={(e) => (setContact(e.target.value), setErrors({ ...errors, contact: '' }))} />
            {failed && (
              <p className="alert error" role="alert">
                <i className="ti ti-alert-circle" aria-hidden="true" />
                {failed}
              </p>
            )}
            <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
              Cek pesanan
            </button>
            <p className="after">
              Punya akun? <Link href="/masuk?next=/akun">Masuk</Link> untuk lihat semua pesanan tanpa nomor pesanan.
            </p>
          </form>
        </div>
        <aside className="help-card">
          <b>Butuh bantuan?</b>
          <p>Lupa nomor pesanan? Chat kami di WhatsApp dan sebutkan email atau nomor HP kamu.</p>
          <a href="#">
            <i className="ti ti-brand-whatsapp" aria-hidden="true" /> Chat WhatsApp
          </a>
        </aside>
      </main>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense>
      <Track />
    </Suspense>
  );
}
