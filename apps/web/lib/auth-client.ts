import { adminClient, anonymousClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

// Talks to /api/auth on the web origin, which next.config.ts proxies to the API (ADR 0001).
export const authClient = createAuthClient({ plugins: [adminClient(), anonymousClient()] });

// Guests (ADR 0005): gives a visitor an anonymous session, only when there is no session at all, so a signed-in
// Customer, an Admin or an existing Guest never gets a second one. Call it right before the first Cart write.
export async function ensureSession() {
  const { data } = await authClient.getSession();
  if (data) return { error: null };
  const { error } = await authClient.signIn.anonymous();
  return { error };
}
