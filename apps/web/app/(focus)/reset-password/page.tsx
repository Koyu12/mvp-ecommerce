'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { Field } from '../../../components/field';
import { authClient } from '../../../lib/auth-client';
import { passwordRules } from '../../../lib/validate';

// The link in the reset email lands here with ?token=. The API sends ?error=INVALID_TOKEN instead when the link is bad.
function Reset() {
  const router = useRouter();
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const rules = passwordRules(password);

  if (!token) {
    return (
      <section className="panel">
        <div>
          <h1>Link tidak berlaku.</h1>
          <p className="lead">Link reset ini tidak berlaku atau sudah kedaluwarsa.</p>
        </div>
        <Link className="btn btn-primary btn-block" href="/masuk?mode=lupa">
          Minta link baru
        </Link>
      </section>
    );
  }
  return (
    <section className="panel" aria-labelledby="reset-title">
      <div>
        <h1 id="reset-title">Password baru.</h1>
        <p className="lead">Pilih password baru untuk akun kamu.</p>
      </div>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(rules.len && rules.mix)) return setError('Password belum memenuhi syarat di bawah.');
          setPending(true);
          const result = await authClient.resetPassword({ token, newPassword: password });
          if (!result.error) return router.push('/masuk');
          setError(result.error.status === 429 ? 'Terlalu banyak percobaan. Tunggu semenit lalu coba lagi.' : 'Link ini tidak berlaku atau sudah kedaluwarsa.');
          setPending(false);
        }}
      >
        <div>
          <Field id="n-pw" label="Password baru" type="password" autoComplete="new-password" value={password} error={error} onChange={(e) => (setPassword(e.target.value), setError(''))} />
          <ul className="rules" style={{ marginTop: 'var(--space-xs)' }}>
            <li className={rules.len ? 'ok' : undefined}>Minimal 8 karakter</li>
            <li className={rules.mix ? 'ok' : undefined}>Ada huruf dan angka</li>
          </ul>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
          Simpan password
        </button>
      </form>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense>
        <Reset />
      </Suspense>
    </AuthShell>
  );
}
