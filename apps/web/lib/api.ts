// Calls the API through the same-origin /api proxy (ADR 0001; directly when rendering on the server), in the result shape useSubmit expects.
// On failure, `body` is the parsed error response, for routes that answer with more than a message.
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown, headers?: Record<string, string>) {
  // On the server there is no same-origin proxy, so server components call the API directly.
  const base = typeof window === 'undefined' ? (process.env.API_URL ?? 'http://localhost:3001') : '';
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { ...(body === undefined ? undefined : { 'Content-Type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const message = Array.isArray(json?.message) ? json.message.join('; ') : json?.message;
    return { data: null, error: { status: res.status, message: typeof message === 'string' ? message : undefined, body: json as unknown } };
  }
  return { data: json as T, error: null };
}
