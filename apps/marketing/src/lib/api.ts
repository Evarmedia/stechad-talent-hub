// Public, unauthenticated endpoints only: the marketing site carries no identity or API client.
export const apiBase = () => (import.meta.env.VITE_BACKEND_URL || '/api').replace(/\/$/, '');

export class RequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}
export async function getJSON<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, { signal, headers: { Accept: 'application/json' } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new RequestError(body?.message || 'Request failed', response.status, body?.code);
  return body?.data as T;
}
export async function postJSON<T>(path: string, payload: unknown): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new RequestError(body?.message || 'Request failed', response.status, body?.code);
  return body?.data as T;
}
