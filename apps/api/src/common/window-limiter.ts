import type { Clock } from '../infra/clock';

// Fixed-window counter per key; returns false once `max` hits land inside one window.
// shortcut: in-memory and per process like Better Auth's own limits; move to shared storage with them.
export function windowLimiter(clock: Clock, max: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (key: string): boolean => {
    const now = clock.now().getTime();
    // Keeps memory bounded when an attacker sprays many distinct keys.
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    return ++entry.count <= max;
  };
}
