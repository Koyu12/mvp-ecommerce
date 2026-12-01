import { api } from './api';

// Sign-up cannot save the phone: the account has no session until its email is verified (decision 15). The number waits in this
// browser, and the first sign-in with that email saves it to the Profile.
const KEY = 'raku:pending-phone';

export function rememberPhone(email: string, phone: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ email: email.trim().toLowerCase(), phone }));
  } catch {
    // Storage can be blocked; the phone is optional and can be added on the Profile page.
  }
}

export async function savePendingPhone(email: string) {
  try {
    const pending = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { email: string; phone: string } | null;
    if (!pending || pending.email !== email.trim().toLowerCase()) return;
    await api('/profile', 'PATCH', { phone: pending.phone });
    localStorage.removeItem(KEY);
  } catch {
    // Same: a missing phone is not worth stopping a sign-in for.
  }
}
