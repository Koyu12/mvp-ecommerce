'use client';

import type { Address, Order, OrderSummary, Profile } from '@mvp/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { AddressForm } from '../../../components/account/address-form';
import { useCart } from '../../../components/cart-provider';
import { Field } from '../../../components/field';
import { useToast } from '../../../components/toast';
import { api } from '../../../lib/api';
import { authClient } from '../../../lib/auth-client';
import { formatDay, formatIdr, formatTime } from '../../../lib/format';
import { GROUP, GROUPS, type OrderGroup } from '../../../lib/order-status';
import { reorder } from '../../../lib/reorder';
import { isPhone, passwordRules } from '../../../lib/validate';
import '../../../styles/pages/account.css';

const TABS = { pesanan: 'Pesanan', alamat: 'Alamat', profil: 'Profil' } as const;
type Tab = keyof typeof TABS;
const ICONS: Record<Tab, string> = { pesanan: 'package', alamat: 'map-pin', profil: 'user' };
const FILTERS: [OrderGroup | 'all', string][] = [
  ['all', 'Semua'],
  ['unpaid', 'Belum bayar'],
  ['packed', 'Dikemas'],
  ['shipped', 'Dikirim'],
  ['done', 'Selesai'],
  ['cancelled', 'Dibatalkan'],
];
const optionLabel = (o: string) => (/^\d+$/.test(o) ? `EU ${o}` : o);

function Orders() {
  const router = useRouter();
  const { refresh } = useCart();
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [filter, setFilter] = useState<OrderGroup | 'all'>('all');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void api<OrderSummary[]>('/orders').then((r) => setOrders(r.data ?? []));
  }, []);

  // The list has no variant ids, so "Beli lagi" reads the whole Order first.
  const buyAgain = async (id: string) => {
    setBusy(id);
    const full = await api<Order>(`/orders/${id}`);
    if (full.data) await reorder(full.data);
    await refresh();
    router.push('/keranjang');
  };

  const list = (orders ?? []).filter((o) => filter === 'all' || GROUP[o.status] === filter);
  return (
    <section className="tab" aria-label="Pesanan" style={{ padding: 0 }}>
      <div className="status-filter" role="group" aria-label="Filter status">
        {FILTERS.map(([key, label]) => (
          <button key={key} className="fchip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>
      {orders === null ? (
        <div className="orders" aria-busy="true">
          {[0, 1].map((i) => (
            <div className="order" key={i}>
              <div className="skel" style={{ width: '30%' }} />
              <div className="order-items">
                <div className="thumb" />
                <div className="skel" style={{ width: '40%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="empty">
          <p style={{ margin: 0 }}>
            <b style={{ fontWeight: 'var(--weight-medium)' }}>Belum ada pesanan di sini.</b>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Sepatu yang kamu beli akan muncul di halaman ini.
          </p>
          <Link className="btn btn-secondary" href="/katalog/semua">
            Lihat koleksi
          </Link>
        </div>
      ) : (
        <div className="orders">
          {list.map((o) => {
            const group = GROUP[o.status];
            const s = GROUPS[group];
            return (
              <article className="order" key={o.id}>
                <div className="order-top">
                  <div>
                    <b>{o.number}</b>
                    <div className="caption">{formatDay(o.createdAt)}</div>
                  </div>
                  <span className={`status ${s.cls}`}>
                    <i className={`ti ti-${s.icon}`} aria-hidden="true" />
                    {s.label}
                  </span>
                </div>
                <div className="order-items">
                  {o.items.map((item, i) => (
                    <div className="thumb" key={i}>
                      {item.image && <img src={item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    </div>
                  ))}
                  <div className="names">
                    {o.items.map((item, i) => (
                      <span key={i}>{[item.productName, ...item.options.map(optionLabel)].join(' · ')}</span>
                    ))}
                  </div>
                </div>
                {o.payBefore && (
                  <p className="caption" style={{ margin: 0 }}>
                    Bayar sebelum {formatTime(o.payBefore)}
                  </p>
                )}
                <div className="order-bottom">
                  <span className="ord-total">
                    Total <b>{formatIdr(o.total)}</b>
                  </span>
                  <div className="acts">
                    {group === 'unpaid' && (
                      <Link className="btn btn-primary btn-sm" href={`/pembayaran/${o.id}`}>
                        Bayar sekarang
                      </Link>
                    )}
                    {group === 'shipped' && (
                      <Link className="btn btn-primary btn-sm" href={`/pesanan/${o.id}`}>
                        Lacak
                      </Link>
                    )}
                    {(group === 'packed' || group === 'done') && (
                      <Link className="btn btn-secondary btn-sm" href={`/pesanan/${o.id}`}>
                        Lihat detail
                      </Link>
                    )}
                    {(group === 'done' || group === 'cancelled') && (
                      <button className="btn btn-secondary btn-sm" disabled={busy === o.id} onClick={() => buyAgain(o.id)}>
                        Beli lagi
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Addresses() {
  const toast = useToast();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<Address | 'new' | null>(null);

  useEffect(() => {
    void api<Address[]>('/addresses').then((r) => setAddresses(r.data ?? []));
  }, []);

  const saved = (a: Address) => {
    setAddresses((list) => (list ?? []).some((x) => x.id === a.id) ? (list ?? []).map((x) => (x.id === a.id ? a : x)) : [...(list ?? []), a]);
    setEditing(null);
    toast('Alamat tersimpan.');
  };
  const remove = async (a: Address) => {
    if (!confirm('Hapus alamat ini?')) return;
    const r = await api(`/addresses/${a.id}`, 'DELETE');
    if (r.error) return toast('Alamat belum bisa dihapus.');
    setAddresses((list) => (list ?? []).filter((x) => x.id !== a.id));
    toast('Alamat dihapus.');
  };

  return (
    <section className="tab" aria-label="Alamat" style={{ padding: 0 }}>
      <h2>Alamat tersimpan</h2>
      {editing ? (
        <AddressForm address={editing === 'new' ? null : editing} onSaved={saved} onCancel={() => setEditing(null)} />
      ) : (
        <div className="addrs">
          {(addresses ?? []).map((a) => (
            <article className="addr" key={a.id}>
              <div className="addr-head">
                <b>{a.recipientName}</b>
              </div>
              <span>{a.phone}</span>
              <p>{[a.line1, a.district, a.city, `${a.region} ${a.postalCode}`].filter(Boolean).join(', ')}</p>
              {a.note && <p>Catatan: {a.note}</p>}
              <div className="addr-acts">
                <button onClick={() => setEditing(a)}>Ubah</button>
                <button onClick={() => remove(a)}>Hapus</button>
              </div>
            </article>
          ))}
          <button className="add-addr" onClick={() => setEditing('new')}>
            <span>
              <i className="ti ti-plus" aria-hidden="true" /> Tambah alamat
            </span>
          </button>
        </div>
      )}
    </section>
  );
}

function ProfileTab({ email }: { email: string }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '' });
  const [pw, setPw] = useState({ old: '', next: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    void api<Profile>('/profile').then((r) => r.data && setForm({ name: r.data.name, phone: r.data.phone ?? '' }));
  }, []);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const found = { name: form.name.trim() ? '' : 'Isi nama kamu.', phone: !form.phone.trim() || isPhone(form.phone) ? '' : 'Nomor HP diawali 08, 10–13 angka.' };
    setErrors(found);
    if (found.name || found.phone) return;
    const r = await api('/profile', 'PATCH', { name: form.name.trim(), phone: form.phone.trim() });
    toast(r.error ? 'Profil belum bisa disimpan.' : 'Profil tersimpan.');
  };
  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    const rules = passwordRules(pw.next);
    const found = { old: pw.old ? '' : 'Isi password sekarang.', next: rules.len && rules.mix ? '' : 'Minimal 8 karakter, ada huruf dan angka.' };
    setErrors(found);
    if (found.old || found.next) return;
    const r = await authClient.changePassword({ currentPassword: pw.old, newPassword: pw.next });
    if (r.error) return setErrors({ old: r.error.status === 400 || r.error.status === 401 ? 'Password sekarang salah.' : 'Password belum bisa diganti. Coba lagi.' });
    setPw({ old: '', next: '' });
    toast('Password diganti.');
  };

  return (
    <section className="tab" aria-label="Profil" style={{ padding: 0 }}>
      <div className="profile">
        <form noValidate onSubmit={saveProfile}>
          <h2>Data diri</h2>
          <Field label="Nama" id="p-name" autoComplete="name" value={form.name} error={errors.name} onChange={(e) => (setForm({ ...form, name: e.target.value }), setErrors({ ...errors, name: '' }))} />
          <div className="field">
            <label htmlFor="p-email">Email</label>
            <input className="input" id="p-email" type="email" value={email} disabled />
            <span className="verified">
              <i className="ti ti-circle-check" aria-hidden="true" />
              Terverifikasi. Hubungi kami untuk ganti email.
            </span>
          </div>
          <Field label="Nomor HP" id="p-phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} error={errors.phone} onChange={(e) => (setForm({ ...form, phone: e.target.value }), setErrors({ ...errors, phone: '' }))} />
          <button className="btn btn-primary" type="submit">
            Simpan
          </button>
        </form>
        <form className="section-line" noValidate onSubmit={savePassword}>
          <h2>Ganti password</h2>
          <Field label="Password sekarang" id="p-old" type="password" autoComplete="current-password" value={pw.old} error={errors.old} onChange={(e) => (setPw({ ...pw, old: e.target.value }), setErrors({ ...errors, old: '' }))} />
          <Field label="Password baru" id="p-new" type="password" autoComplete="new-password" value={pw.next} helper="Minimal 8 karakter, ada huruf dan angka." error={errors.next} onChange={(e) => (setPw({ ...pw, next: e.target.value }), setErrors({ ...errors, next: '' }))} />
          <button className="btn btn-secondary" type="submit">
            Ganti password
          </button>
        </form>
      </div>
    </section>
  );
}

function Account() {
  const router = useRouter();
  const session = authClient.useSession();
  const asked = useSearchParams().get('tab');
  const tab: Tab = (Object.keys(TABS) as Tab[]).find((t) => t === asked) ?? 'pesanan';
  const user = session.data && !session.data.user.isAnonymous ? session.data.user : null;
  const logout = useCallback(async () => {
    await authClient.signOut();
    router.push('/');
  }, [router]);

  useEffect(() => {
    document.title = `${TABS[tab]} — Raku`;
  }, [tab]);

  if (session.isPending) return <main className="wrap acc" aria-busy="true" />;
  // A Guest has no account page: their Orders are found with Track order, or move to an account on sign-up or sign-in.
  if (!user) {
    return (
      <main className="wrap acc">
        <header>
          <h1>Akun kamu.</h1>
          <p className="muted" style={{ margin: 'var(--space-xs) 0 0' }}>
            Masuk untuk lihat pesanan dan alamat tersimpan.
          </p>
        </header>
        <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link className="btn btn-primary" href="/masuk?next=/akun" style={{ textDecoration: 'none' }}>
            Masuk
          </Link>
          <Link className="btn btn-secondary" href="/masuk?mode=daftar">
            Daftar
          </Link>
          <Link className="btn btn-secondary" href="/cek-pesanan">
            Cek pesanan
          </Link>
        </div>
      </main>
    );
  }
  return (
    <main className="wrap acc">
      <header>
        <h1>Halo, {user.name.split(' ')[0]}.</h1>
        <p className="muted" style={{ margin: 'var(--space-xs) 0 0' }}>
          {user.email}
        </p>
      </header>
      <nav className="acc-nav" aria-label="Akun">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={`/akun?tab=${t}`} aria-current={t === tab ? 'page' : undefined}>
            <i className={`ti ti-${ICONS[t]}`} aria-hidden="true" />
            {TABS[t]}
          </Link>
        ))}
        <button className="logout" onClick={logout}>
          <i className="ti ti-logout" aria-hidden="true" />
          Keluar
        </button>
      </nav>
      <div>
        {tab === 'pesanan' && <Orders />}
        {tab === 'alamat' && <Addresses />}
        {tab === 'profil' && <ProfileTab email={user.email} />}
      </div>
    </main>
  );
}

export default function AccountPage() {
  return (
    <div className="pg-account">
      <Suspense>
        <Account />
      </Suspense>
    </div>
  );
}
