'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { rememberPhone, savePendingPhone } from '../../lib/pending-phone';
import { emailError, isPhone, passwordRules } from '../../lib/validate';
import { Field } from '../field';

// Only a path on this site counts as "where to go next".
export const useNext = (fallback: string) => {
  const next = useSearchParams().get('next');
  return next?.startsWith('/') && !next.startsWith('//') ? next : fallback;
};

function Password({ id, label, aside, autoComplete, error, value, onChange, describedBy }: {
  id: string;
  label: React.ReactNode;
  aside?: React.ReactNode;
  autoComplete: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      id={id}
      label={label}
      aside={aside}
      error={error}
      control={(p) => (
        <div className="pw">
          <input {...p} aria-describedby={[describedBy, p['aria-describedby']].filter(Boolean).join(' ') || undefined} type={shown ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
          <button type="button" aria-label={shown ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
            <i className={`ti ti-eye${shown ? '-off' : ''}`} aria-hidden="true" />
          </button>
        </div>
      )}
    />
  );
}

const Tabs = ({ mode }: { mode: 'login' | 'daftar' }) => (
  <nav className="tabs" aria-label="Masuk atau daftar">
    <Link href="/masuk" aria-current={mode === 'login' ? 'page' : undefined}>
      Masuk
    </Link>
    <Link href="/masuk?mode=daftar" aria-current={mode === 'daftar' ? 'page' : undefined}>
      Daftar
    </Link>
  </nav>
);

export function LoginPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const next = useNext('/akun');
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (field: 'email' | 'password', value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '' }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFailed(null);
    const found = { email: emailError(form.email), password: form.password ? '' : 'Isi password dulu.' };
    setErrors(found);
    if (found.email || found.password) return;
    setPending(true);
    const result = await authClient.signIn.email({ email: form.email.trim(), password: form.password });
    if (!result.error) {
      await savePendingPhone(form.email);
      return router.push(next);
    }
    // 403: the email is not verified yet.
    if (result.error.status === 403) return router.push(`/verify?email=${encodeURIComponent(form.email.trim())}`);
    setFailed(result.error.status === 429 ? 'Terlalu banyak percobaan. Tunggu semenit lalu coba lagi.' : 'Email atau password salah. Coba lagi.');
    setForm((f) => ({ ...f, password: '' }));
    setPending(false);
  };

  return (
    <section className="panel" aria-labelledby="login-title">
      <div>
        <h1 id="login-title">Halo lagi.</h1>
        <p className="lead">Masuk untuk lihat pesanan dan alamat tersimpan.</p>
      </div>
      <Tabs mode="login" />
      {params.get('verified') && !params.get('error') && (
        <p className="alert success" role="status">
          <i className="ti ti-check" aria-hidden="true" />
          Email terverifikasi. Silakan masuk.
        </p>
      )}
      {params.get('error') && (
        <p className="alert error" role="alert">
          <i className="ti ti-alert-circle" aria-hidden="true" />
          {params.get('google') ? 'Masuk dengan Google gagal. Coba lagi.' : 'Link verifikasi tidak berlaku atau sudah kedaluwarsa. Masuk untuk minta yang baru.'}
        </p>
      )}
      <button
        className="btn btn-secondary btn-block"
        type="button"
        onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: next, errorCallbackURL: '/masuk?google=1&error=1' })}
      >
        <i className="ti ti-brand-google" aria-hidden="true" />
        Lanjut dengan Google
      </button>
      <div className="divider">atau pakai email</div>
      <form noValidate onSubmit={submit}>
        {failed && (
          <p className="alert error" role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" />
            {failed}
          </p>
        )}
        <Field id="l-email" label="Email" type="email" autoComplete="email" placeholder="nama@email.com" value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
        <Password
          id="l-pw"
          label="Password"
          aside={<Link href="/masuk?mode=lupa">Lupa password?</Link>}
          autoComplete="current-password"
          value={form.password}
          error={errors.password}
          onChange={(v) => set('password', v)}
        />
        <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
          Masuk
        </button>
      </form>
      <div className="guest">
        <span>Belanja tanpa akun juga bisa.</span>
        <span>
          <Link href="/cek-pesanan">Cek pesanan</Link> pakai nomor pesanan dan email.
        </span>
      </div>
    </section>
  );
}

export function RegisterPanel() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [taken, setTaken] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const rules = passwordRules(form.password);
  const set = (field: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '' }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTaken(false);
    setFailed(null);
    const phone = form.phone.trim();
    const found = {
      name: form.name.trim() ? '' : 'Isi nama kamu.',
      email: emailError(form.email),
      phone: !phone || isPhone(phone) ? '' : 'Nomor HP diawali 08, 10–13 angka.',
      password: rules.len && rules.mix ? '' : 'Password belum memenuhi syarat di atas.',
      agree: agree ? '' : 'Centang dulu untuk lanjut.',
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setPending(true);
    const result = await authClient.signUp.email({ name: form.name.trim(), email: form.email.trim(), password: form.password, callbackURL: '/masuk?verified=1' });
    if (!result.error) {
      if (phone) rememberPhone(form.email, phone);
      return router.push(`/verify?email=${encodeURIComponent(form.email.trim())}`);
    }
    if (result.error.code === 'USER_ALREADY_EXISTS' || result.error.status === 422) setTaken(true);
    else setFailed(result.error.status === 429 ? 'Terlalu banyak percobaan. Tunggu semenit lalu coba lagi.' : (result.error.message ?? 'Belum bisa membuat akun. Coba lagi.'));
    setPending(false);
  };

  return (
    <section className="panel" aria-labelledby="register-title">
      <div>
        <h1 id="register-title">Buat akun.</h1>
        <p className="lead">Checkout lebih cepat, lacak pesanan kapan saja.</p>
      </div>
      <Tabs mode="daftar" />
      <button
        className="btn btn-secondary btn-block"
        type="button"
        onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: '/akun', errorCallbackURL: '/masuk?google=1&error=1' })}
      >
        <i className="ti ti-brand-google" aria-hidden="true" />
        Daftar dengan Google
      </button>
      <div className="divider">atau pakai email</div>
      <form noValidate onSubmit={submit}>
        {taken && (
          <p className="alert error" role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" />
            <span>
              Email ini sudah terdaftar. <Link href="/masuk" style={{ color: 'inherit' }}>Masuk</Link> atau pakai email lain.
            </span>
          </p>
        )}
        {failed && (
          <p className="alert error" role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" />
            {failed}
          </p>
        )}
        <Field id="r-name" label="Nama" autoComplete="name" placeholder="Nama kamu" value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} />
        <Field id="r-email" label="Email" type="email" autoComplete="email" placeholder="nama@email.com" value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
        <Field
          id="r-phone"
          label={
            <>
              Nomor HP <span className="opt-label">(opsional)</span>
            </>
          }
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0812 3456 7890"
          value={form.phone}
          error={errors.phone}
          onChange={(e) => set('phone', e.target.value)}
        />
        <div>
          <Password id="r-pw" label="Password" autoComplete="new-password" value={form.password} error={errors.password} describedBy="r-rules" onChange={(v) => set('password', v)} />
          <ul className="rules" id="r-rules" style={{ marginTop: 'var(--space-xs)' }}>
            <li className={rules.len ? 'ok' : undefined}>Minimal 8 karakter</li>
            <li className={rules.mix ? 'ok' : undefined}>Ada huruf dan angka</li>
          </ul>
        </div>
        <label className={`agree${errors.agree ? ' is-error' : ''}`}>
          <input
            type="checkbox"
            checked={agree}
            aria-invalid={errors.agree ? true : undefined}
            onChange={(e) => {
              setAgree(e.target.checked);
              setErrors((x) => ({ ...x, agree: '' }));
            }}
          />
          {/* The terms checkbox only blocks the submit (decision 15); nothing is stored. */}
          <span>
            Saya setuju dengan <Link href="/syarat">Syarat</Link> dan <Link href="/privasi">Kebijakan privasi</Link> Raku.
          </span>
        </label>
        {errors.agree && (
          <span className="help error">
            <i className="ti ti-alert-circle" aria-hidden="true" /> {errors.agree}
          </span>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
          Buat akun
        </button>
      </form>
    </section>
  );
}

export function ForgotPanel() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [pending, setPending] = useState(false);

  const send = async (to: string) => {
    const result = await authClient.requestPasswordReset({ email: to, redirectTo: '/reset-password' });
    return result.error ? (result.error.status === 429 ? 'Terlalu banyak percobaan. Tunggu semenit lalu coba lagi.' : 'Belum bisa mengirim link. Coba lagi.') : '';
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = emailError(email);
    setError(found);
    if (found) return;
    setPending(true);
    const failed = await send(email.trim());
    setPending(false);
    if (failed) return setError(failed);
    setSentTo(email.trim());
  };

  return (
    <section className="panel" aria-labelledby="forgot-title">
      {sentTo ? (
        <div className="done" role="status">
          <div className="icon">
            <i className="ti ti-mail-check" aria-hidden="true" />
          </div>
          <h1 style={{ fontSize: 'var(--text-h2)' }}>Cek email kamu.</h1>
          {/* Drift: the reset link lives 1 hour (Better Auth's default), not the design's 30 minutes. */}
          <p>
            Kalau <b>{sentTo}</b> terdaftar, link reset sudah kami kirim. Link berlaku 1 jam.
          </p>
          <button
            className="btn btn-text"
            style={{ textDecoration: 'underline' }}
            disabled={resent}
            onClick={async () => {
              await send(sentTo);
              setResent(true);
            }}
          >
            {resent ? 'Terkirim lagi' : 'Kirim ulang'}
          </button>
        </div>
      ) : (
        <div>
          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <h1 id="forgot-title">Lupa password?</h1>
            <p className="lead">Tulis email akun kamu. Kami kirim link untuk buat password baru.</p>
          </div>
          <form noValidate onSubmit={submit}>
            <Field id="f-email" label="Email" type="email" autoComplete="email" placeholder="nama@email.com" value={email} error={error} onChange={(e) => (setEmail(e.target.value), setError(''))} />
            <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
              Kirim link reset
            </button>
          </form>
        </div>
      )}
      <p className="switch">
        <Link href="/masuk">
          <i className="ti ti-arrow-left" aria-hidden="true" /> Kembali ke Masuk
        </Link>
      </p>
    </section>
  );
}
