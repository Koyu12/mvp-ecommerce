'use client';

import type { Address, Cart, CheckoutInput, Order, PaymentMethod, Profile, ShortItem } from '@mvp/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Field } from '../../../components/field';
import { api } from '../../../lib/api';
import { authClient } from '../../../lib/auth-client';
import { formatIdr } from '../../../lib/format';
import regions from '../../../lib/regions.json';
import { rememberTrack } from '../../../lib/use-order';
import { emailError, isZip, phoneError } from '../../../lib/validate';
import '../../../styles/pages/checkout.css';

const PROVINCES = Object.keys(regions) as (keyof typeof regions)[];
const NEW = 'new';
const METHODS: { value: PaymentMethod; title: string; detail: string | string[] }[] = [
  { value: 'qris', title: 'QRIS', detail: 'Scan dari aplikasi bank atau e-wallet apa saja' },
  { value: 'ewallet', title: 'E-wallet', detail: ['GoPay', 'OVO', 'DANA', 'ShopeePay'] },
  { value: 'va', title: 'Virtual Account', detail: ['BCA', 'BNI', 'BRI', 'Mandiri', 'Permata'] },
  { value: 'card', title: 'Kartu kredit / debit', detail: ['Visa', 'Mastercard', 'JCB'] },
];
const EMPTY_ADDRESS = { name: '', line1: '', region: '', city: '', district: '', postalCode: '', note: '' };

// Checkout in three steps: Kontak, Alamat, Bayar. Signed-in Customers get their email, phone and saved Addresses filled in;
// a Guest (an anonymous session from the first Cart write) types them in. The Order is placed on the last step.
export default function CheckoutPage() {
  const router = useRouter();
  const session = authClient.useSession();
  const user = session.data && !session.data.user.isAnonymous ? session.data.user : null;
  const [cart, setCart] = useState<Cart | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<Address[]>([]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  // The furthest step reached: later ones stay locked until then.
  const [reached, setReached] = useState<1 | 2 | 3>(1);
  const [done, setDone] = useState({ 1: false, 2: false });
  const [contact, setContact] = useState({ email: '', phone: '' });
  const [addr, setAddr] = useState(EMPTY_ADDRESS);
  const [addressId, setAddressId] = useState(NEW);
  const [method, setMethod] = useState<PaymentMethod>('qris');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // One key per checkout attempt, reused on a retry; any edit makes it a new attempt.
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (session.isPending) return;
    if (!session.data) return setLoaded(true);
    void api<Cart>('/cart').then((r) => {
      setCart(r.data);
      setLoaded(true);
    });
  }, [session.isPending, session.data]);

  // A signed-in Customer: prefill from the account.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    void api<Profile>('/profile').then((r) => setContact((c) => ({ email: c.email || r.data?.email || '', phone: c.phone || r.data?.phone || '' })));
    void api<Address[]>('/addresses').then((r) => {
      setSaved(r.data ?? []);
      if (r.data?.length) setAddressId(r.data[0].id);
    });
    setAddr((a) => ({ ...a, name: a.name || user?.name || '' }));
  }, [userId, user?.name]);

  // The summary is always open on desktop.
  useEffect(() => {
    const mq = matchMedia('(min-width: 1024px)');
    const sync = () => mq.matches && setSummaryOpen(true);
    mq.addEventListener('change', sync);
    sync();
    return () => mq.removeEventListener('change', sync);
  }, []);

  const edit = <T,>(set: (fn: (prev: T) => T) => void, field: keyof T & string, value: string) => {
    key.current = null;
    set((prev) => ({ ...prev, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '' }));
  };
  const setContactField = (field: 'email' | 'phone', value: string) => edit<typeof contact>(setContact, field, value);
  const setAddrField = (field: keyof typeof EMPTY_ADDRESS, value: string) => edit<typeof addr>(setAddr, field, value);

  const open = (s: 1 | 2 | 3) => {
    setStep(s);
    setReached((r) => Math.max(r, s) as 1 | 2 | 3);
    setSubmitError(null);
  };
  const fail = (found: Record<string, string>) => {
    setErrors(found);
    return Object.values(found).every((m) => !m);
  };

  const submitContact = (e: FormEvent) => {
    e.preventDefault();
    if (!fail({ email: emailError(contact.email), phone: phoneError(contact.phone) })) return;
    setDone((d) => ({ ...d, 1: true }));
    open(2);
  };
  const usingSaved = addressId !== NEW && saved.length > 0;
  const submitAddress = (e: FormEvent) => {
    e.preventDefault();
    if (!usingSaved) {
      const ok = fail({
        name: addr.name.trim() ? '' : 'Isi nama penerima.',
        line1: addr.line1.trim().length >= 10 ? '' : 'Tulis alamat lengkap: jalan, nomor, RT/RW.',
        region: addr.region ? '' : 'Pilih provinsi.',
        city: addr.city ? '' : 'Pilih kota.',
        district: addr.district.trim() ? '' : 'Isi kecamatan.',
        postalCode: isZip(addr.postalCode) ? '' : 'Kode pos harus 5 angka.',
      });
      if (!ok) return;
    }
    setDone((d) => ({ ...d, 2: true }));
    open(3);
  };

  const place = async (e: FormEvent) => {
    e.preventDefault();
    setPending(true);
    setSubmitError(null);
    const address = {
      recipientName: addr.name.trim(),
      phone: contact.phone.trim(),
      line1: addr.line1.trim(),
      district: addr.district.trim(),
      city: addr.city,
      region: addr.region,
      postalCode: addr.postalCode.trim(),
      ...(addr.note.trim() ? { note: addr.note.trim() } : {}),
    };
    const body: CheckoutInput = {
      paymentMethod: method,
      email: contact.email.trim(),
      phone: contact.phone.trim(),
      ...(usingSaved ? { addressId } : { address }),
    };
    key.current ??= crypto.randomUUID();
    const r = await api<Order>('/orders', 'POST', body, { 'Idempotency-Key': key.current });
    if (r.data) {
      rememberTrack(r.data, contact.email.trim());
      return router.push(`/pembayaran/${r.data.id}`);
    }
    // 502: the Order is placed but Midtrans could not start its payment. The payment page offers "Bayar sekarang" to try again.
    if (r.error.status === 502) {
      const latest = (await api<Order[]>('/orders')).data?.[0];
      if (latest?.status === 'pending_payment') {
        rememberTrack(latest, contact.email.trim());
        return router.push(`/pembayaran/${latest.id}`);
      }
    }
    const short = (r.error.body as { shortItems?: ShortItem[] } | null)?.shortItems;
    setSubmitError(
      short?.length
        ? short.map((i) => (i.archived ? `${i.productName} sudah tidak dijual.` : `${i.productName}: stok tinggal ${i.available}.`)).join(' ')
        : r.error.status === 401
          ? 'Sesi kamu habis. Muat ulang halaman ini.'
          : (r.error.message ?? 'Pesanan belum bisa dibuat. Coba lagi.'),
    );
    setPending(false);
  };

  const total = cart?.total ?? 0;
  const savedSummary = saved.find((a) => a.id === addressId);
  const addressSummary = usingSaved && savedSummary
    ? `${savedSummary.recipientName}, ${savedSummary.district ?? savedSummary.city}, ${savedSummary.city} ${savedSummary.postalCode}`
    : `${addr.name.trim()}, ${addr.district.trim()}, ${addr.city} ${addr.postalCode}`;
  const stepClass = (n: 1 | 2 | 3) => ['step', step === n && 'is-open', n < 3 && done[n as 1 | 2] && 'is-done', n > reached && 'is-locked'].filter(Boolean).join(' ');

  return (
    <div className="pg-checkout">
      <header className="wrap co-header">
        <Link className="back" href="/keranjang">
          <i className="ti ti-arrow-left" aria-hidden="true" />
          Keranjang
        </Link>
        <Link href="/" aria-label="Raku, beranda">
          <img src="/logo/logo-wordmark.svg" alt="" height={24} />
        </Link>
        <span className="secure">
          <i className="ti ti-lock" aria-hidden="true" />
          Aman
        </span>
      </header>
      <main className="wrap co">
        {loaded && (!cart || cart.items.length === 0) ? (
          <div className="co-main">
            <h1 style={{ marginBottom: 'var(--space-lg)' }}>Checkout</h1>
            <p>Keranjang masih kosong.</p>
            <Link className="btn btn-primary" href="/katalog/semua" style={{ textDecoration: 'none' }}>
              Lihat koleksi
            </Link>
          </div>
        ) : (
          <>
            <details className="summary" open={summaryOpen} onToggle={(e) => setSummaryOpen(e.currentTarget.open)}>
              <summary>
                <span>
                  Ringkasan pesanan <i className="ti ti-chevron-down" aria-hidden="true" />
                </span>
                <b>{formatIdr(total)}</b>
              </summary>
              <div className="sum-body">
                {cart?.items.map((line) => (
                  <div className="item" key={line.variantId}>
                    <div className="thumb">{line.image && <img src={line.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>
                    <div>
                      <div style={{ fontSize: 'var(--text-small)' }}>{line.productName}</div>
                      <div className="caption">
                        {[line.category.name, ...line.options.map((o) => (/^\d+$/.test(o) ? `EU ${o}` : o)), `${line.quantity} pasang`].join(' · ')}
                      </div>
                    </div>
                    <div style={{ fontSize: 'var(--text-small)', fontWeight: 'var(--weight-medium)' }}>{formatIdr(line.lineTotal)}</div>
                  </div>
                ))}
                <div className="lines">
                  <div>
                    <span>Subtotal</span>
                    <span>{formatIdr(cart?.subtotal ?? 0)}</span>
                  </div>
                  <div>
                    <span>Ongkir</span>
                    <span>{formatIdr(cart?.shippingFee ?? 0)}</span>
                  </div>
                  <div className="grand">
                    <span>Total</span>
                    <span>{formatIdr(total)}</span>
                  </div>
                </div>
                {/* DRAFT: klaim "rancangan sendiri, dibuat di Indonesia" belum dikonfirmasi */}
                <div className="assure">
                  <span>
                    <i className="ti ti-circle-check ok" aria-hidden="true" /> Rancangan sendiri, dibuat di Indonesia
                  </span>
                  <span>
                    <i className="ti ti-arrows-exchange" aria-hidden="true" /> Tukar ukuran 7 hari
                  </span>
                </div>
              </div>
            </details>

            <div className="co-main">
              <h1 style={{ marginBottom: 'var(--space-lg)' }}>Checkout</h1>

              <section className={stepClass(1)} aria-labelledby="s1-title">
                <div className="step-head">
                  <h2 id="s1-title">
                    <span className="num">1</span>Kontak
                  </h2>
                  <button type="button" className="btn btn-text edit" onClick={() => open(1)}>
                    Ubah
                  </button>
                </div>
                <p className="step-sum">
                  {contact.email.trim()} · {contact.phone.trim()}
                </p>
                <form className="step-body" noValidate onSubmit={submitContact}>
                  {!user && (
                    <p className="note">
                      Sudah punya akun? <Link href="/masuk?next=/checkout">Masuk</Link> untuk isi otomatis. Atau lanjut tanpa akun.
                    </p>
                  )}
                  <Field label="Email" id="email" type="email" autoComplete="email" placeholder="nama@email.com" value={contact.email} error={errors.email} onChange={(e) => setContactField('email', e.target.value)} />
                  <Field
                    label="Nomor HP (WhatsApp)"
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0812 3456 7890"
                    value={contact.phone}
                    helper="Untuk update pengiriman dan kurir."
                    error={errors.phone}
                    onChange={(e) => setContactField('phone', e.target.value)}
                  />
                  <button className="btn btn-primary btn-block" type="submit">
                    Lanjut ke alamat
                  </button>
                </form>
              </section>

              <section className={stepClass(2)} aria-labelledby="s2-title">
                <div className="step-head">
                  <h2 id="s2-title">
                    <span className="num">2</span>Alamat
                  </h2>
                  <button type="button" className="btn btn-text edit" onClick={() => open(2)}>
                    Ubah
                  </button>
                </div>
                <p className="step-sum">{addressSummary}</p>
                <form className="step-body" noValidate onSubmit={submitAddress}>
                  {saved.length > 0 && (
                    <fieldset className="opts">
                      <legend>Alamat tersimpan</legend>
                      {saved.map((a) => (
                        <label className="opt" key={a.id}>
                          <input type="radio" name="address" checked={addressId === a.id} onChange={() => ((key.current = null), setAddressId(a.id))} />
                          <span>
                            <b>{a.recipientName}</b>
                            <span className="muted">
                              {[a.line1, a.district, a.city, a.region, a.postalCode].filter(Boolean).join(', ')}
                            </span>
                          </span>
                          <span />
                        </label>
                      ))}
                      <label className="opt">
                        <input type="radio" name="address" checked={addressId === NEW} onChange={() => ((key.current = null), setAddressId(NEW))} />
                        <span>
                          <b>Alamat baru</b>
                        </span>
                        <span />
                      </label>
                    </fieldset>
                  )}
                  {!usingSaved && (
                    <>
                      <Field label="Nama penerima" id="name" autoComplete="name" placeholder="Nama sesuai KTP" value={addr.name} error={errors.name} onChange={(e) => setAddrField('name', e.target.value)} />
                      <Field
                        label="Alamat lengkap"
                        id="addr"
                        error={errors.line1}
                        control={(p) => (
                          <textarea {...p} autoComplete="street-address" placeholder="Jl. Kemang Raya No. 10, RT 02/RW 03" value={addr.line1} onChange={(e) => setAddrField('line1', e.target.value)} />
                        )}
                      />
                      <div className="two">
                        <Field
                          label="Provinsi"
                          id="prov"
                          error={errors.region}
                          control={(p) => (
                            <select
                              {...p}
                              value={addr.region}
                              onChange={(e) => {
                                setAddrField('region', e.target.value);
                                setAddrField('city', '');
                              }}
                            >
                              <option value="">Pilih provinsi</option>
                              {PROVINCES.map((name) => (
                                <option key={name}>{name}</option>
                              ))}
                            </select>
                          )}
                        />
                        <Field
                          label="Kota / kabupaten"
                          id="city"
                          error={errors.city}
                          control={(p) => (
                            <select {...p} value={addr.city} disabled={!addr.region} onChange={(e) => setAddrField('city', e.target.value)}>
                              <option value="">Pilih kota</option>
                              {(regions[addr.region as keyof typeof regions] ?? []).map((name) => (
                                <option key={name}>{name}</option>
                              ))}
                            </select>
                          )}
                        />
                        <Field label="Kecamatan" id="dist" autoComplete="address-level3" placeholder="Mampang Prapatan" value={addr.district} error={errors.district} onChange={(e) => setAddrField('district', e.target.value)} />
                        <Field label="Kode pos" id="zip" inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder="12730" value={addr.postalCode} error={errors.postalCode} onChange={(e) => setAddrField('postalCode', e.target.value)} />
                      </div>
                      <Field
                        label={
                          <>
                            Catatan untuk kurir <span className="opt-label">(opsional)</span>
                          </>
                        }
                        id="memo"
                        placeholder="Pagar hitam, titip ke satpam"
                        value={addr.note}
                        onChange={(e) => setAddrField('note', e.target.value)}
                      />
                    </>
                  )}
                  {/* Drift (issue #25, decision 3): one flat Shipping fee instead of a courier list. */}
                  <div className="opt" style={{ cursor: 'default' }}>
                    <i className="ti ti-truck" aria-hidden="true" style={{ fontSize: 20 }} />
                    <span>
                      <b>Ongkir</b>
                    </span>
                    <span className="price">{formatIdr(cart?.shippingFee ?? 0)}</span>
                  </div>
                  <button className="btn btn-primary btn-block" type="submit">
                    Lanjut ke pembayaran
                  </button>
                </form>
              </section>

              <section className={stepClass(3)} aria-labelledby="s3-title">
                <div className="step-head">
                  <h2 id="s3-title">
                    <span className="num">3</span>Bayar
                  </h2>
                </div>
                <form className="step-body" noValidate onSubmit={place}>
                  <fieldset className="opts">
                    <legend>Metode pembayaran</legend>
                    {METHODS.map((m) => (
                      <label className="opt" key={m.value}>
                        <input type="radio" name="pay" value={m.value} checked={method === m.value} onChange={() => ((key.current = null), setMethod(m.value))} />
                        <span>
                          <b>{m.title}</b>
                          {typeof m.detail === 'string' ? (
                            <span className="muted">{m.detail}</span>
                          ) : (
                            <span className="pay-icons">
                              {m.detail.map((d) => (
                                <span key={d}>{d}</span>
                              ))}
                            </span>
                          )}
                        </span>
                        <span />
                      </label>
                    ))}
                  </fieldset>
                  <p className="note">Pembayaran diproses oleh Midtrans. Kami tidak menyimpan data kartu kamu.</p>
                  {submitError && (
                    <p className="alert error" role="alert">
                      <i className="ti ti-alert-circle" aria-hidden="true" />
                      {submitError}
                    </p>
                  )}
                  <button className="btn btn-primary btn-block" type="submit" disabled={pending} aria-busy={pending}>
                    {pending ? <i className="ti ti-loader-2 spin" aria-hidden="true" /> : `Bayar ${formatIdr(total)}`}
                  </button>
                  <p className="caption" style={{ margin: 0, textAlign: 'center' }}>
                    Dengan membayar, kamu setuju dengan <Link href="/syarat">Syarat</Link> dan <Link href="/privasi">Kebijakan privasi</Link>.
                  </p>
                </form>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
