'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { Field } from '../../../components/field';
import { authClient } from '../../../lib/auth-client';
import { emailError } from '../../../lib/validate';

// After sign-up, or a sign-in with an unverified email: the link we mailed activates the account.
function Verify() {
  const [email, setEmail] = useState(useSearchParams().get('email') ?? '');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <section className="panel" aria-labelledby="verify-title">
      <div>
        <h1 id="verify-title">Cek email kamu.</h1>
        <p className="lead">Kami kirim link verifikasi ke email kamu. Buka link itu untuk mengaktifkan akun, lalu masuk.</p>
      </div>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const found = emailError(email);
          setError(found);
          if (found) return;
          setPending(true);
          setSent(false);
          const result = await authClient.sendVerificationEmail({ email: email.trim(), callbackURL: '/masuk?verified=1' });
          if (result.error) setError(result.error.status === 429 ? 'Terlalu banyak percobaan. Tunggu semenit lalu coba lagi.' : 'Belum bisa mengirim. Coba lagi.');
          else setSent(true);
          setPending(false);
        }}
      >
        <Field id="v-email" label="Email" type="email" autoComplete="email" placeholder="nama@email.com" value={email} error={error} onChange={(e) => (setEmail(e.target.value), setError(''))} />
        {sent && (
          <p className="alert success" role="status">
            <i className="ti ti-check" aria-hidden="true" />
            Terkirim. Cek inbox kamu.
          </p>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
          Kirim ulang email verifikasi
        </button>
      </form>
      <p className="switch">
        <Link href="/masuk">
          <i className="ti ti-arrow-left" aria-hidden="true" /> Kembali ke Masuk
        </Link>
      </p>
    </section>
  );
}

export default function VerifyPage() {
  return (
    <AuthShell>
      <Suspense>
        <Verify />
      </Suspense>
    </AuthShell>
  );
}
