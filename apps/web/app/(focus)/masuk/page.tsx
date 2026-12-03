'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { AuthShell } from '../../../components/auth/auth-shell';
import { ForgotPanel, LoginPanel, RegisterPanel, useNext } from '../../../components/auth/auth-panels';
import { authClient } from '../../../lib/auth-client';

const TITLES = { login: 'Masuk', daftar: 'Daftar', lupa: 'Lupa password' };

// Masuk, Daftar and "Lupa password" are one page, picked by ?mode=. (The old /login and /signup redirect here.)
function Masuk() {
  const router = useRouter();
  const mode = (['daftar', 'lupa'] as const).find((m) => m === useSearchParams().get('mode')) ?? 'login';
  const next = useNext('/akun');
  const session = authClient.useSession();
  // Signed in already: nothing to do here. A Guest's anonymous session does not count.
  const signedIn = session.data && !session.data.user.isAnonymous;
  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);
  useEffect(() => {
    document.title = `${TITLES[mode]} — Raku`;
  }, [mode]);

  return <AuthShell>{mode === 'daftar' ? <RegisterPanel /> : mode === 'lupa' ? <ForgotPanel /> : <LoginPanel />}</AuthShell>;
}

export default function MasukPage() {
  return (
    <Suspense>
      <Masuk />
    </Suspense>
  );
}
