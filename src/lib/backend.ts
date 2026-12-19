/**
 * Public (customer-facing) access to the database: plain fetch calls to the same Supabase REST API that the
 * full supabase-js client uses, with the same anon key and the same row-level security. The full client
 * (≈65 KB gzipped, with auth and realtime) is only loaded by the admin panel.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR-PROJECT'));

export interface ApiError {
  message: string;
  code?: string;
  /** true when the request never got an answer (offline, timeout, connection reset) */
  network?: boolean;
}
export interface ApiResult<T> {
  data: T | null;
  error: ApiError | null;
}

const TIMEOUT_MS = 20_000;

async function call<T>(path: string, init: RequestInit): Promise<ApiResult<T>> {
  if (!isSupabaseConfigured) return { data: null, error: { message: 'not_configured' } };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: {
        apikey: SUPABASE_ANON_KEY!,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...init.headers,
      },
    });
  } catch (e) {
    // Chrome: "Failed to fetch", Safari: "Load failed", Firefox: "NetworkError…", or our own timeout
    return { data: null, error: { message: `network: ${(e as Error)?.message || 'request failed'}`, network: true } };
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text().catch(() => '');
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const b = (body ?? {}) as { message?: string; code?: string };
    return { data: null, error: { message: b.message || `http_${res.status}`, code: b.code } };
  }
  return { data: body as T, error: null };
}

/** Calls a database function (POST /rest/v1/rpc/<name>), as supabase.rpc() does. */
export function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<ApiResult<T>> {
  return call<T>(`rpc/${encodeURIComponent(name)}`, { method: 'POST', body: JSON.stringify(args) });
}

/** Reads a table with a PostgREST query string, e.g. select('products', 'select=*&active=eq.true&order=sort'). */
export function select<T = unknown>(table: string, query: string): Promise<ApiResult<T[]>> {
  return call<T[]>(`${encodeURIComponent(table)}?${query}`, { method: 'GET' });
}
