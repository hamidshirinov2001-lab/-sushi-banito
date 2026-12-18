/**
 * Privacy-friendly first-party usage counts.
 * - no cookies, no IP stored, no personal data: only random IDs kept on this device
 * - off when the visitor opts out (footer switch), or the browser sends Do Not Track / Global Privacy Control
 * - events are batched and sent to our own database (log_events RPC); failures are silently dropped
 */
type Evt = 'page_view' | 'product_view' | 'add_to_cart' | 'checkout_start' | 'order_placed';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const VID = 'banito-vid';
const SID = 'banito-sid';
let queue: Record<string, string>[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let hooked = false;

const rid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function analyticsAllowed(): boolean {
  if (typeof window === 'undefined' || !url || !key) return false;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (n.doNotTrack === '1' || n.globalPrivacyControl) return false;
  try {
    const ui = JSON.parse(localStorage.getItem('banito-ui-v1') || '{}');
    if (ui?.state?.analyticsOff) return false;
  } catch {}
  return true;
}

function ids() {
  let vid = localStorage.getItem(VID);
  if (!vid) localStorage.setItem(VID, (vid = rid()));
  // a visit ends after 30 minutes without activity
  let s: { id: string; t: number } | null = null;
  try {
    s = JSON.parse(sessionStorage.getItem(SID) || 'null');
  } catch {}
  if (!s || Date.now() - s.t > 30 * 60 * 1000) s = { id: rid(), t: Date.now() };
  s.t = Date.now();
  sessionStorage.setItem(SID, JSON.stringify(s));
  return { vid, sid: s.id };
}

function flush() {
  timer = null;
  if (!queue.length || !url || !key) return;
  const body = JSON.stringify({ p: queue.splice(0, 30) });
  fetch(`${url}/rest/v1/rpc/log_events`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body,
  }).catch(() => {});
}

export function track(evt: Evt, pid?: string) {
  try {
    if (!analyticsAllowed()) return;
    const { vid, sid } = ids();
    queue.push({ vid, sid, evt, ...(pid ? { pid } : {}), path: location.pathname });
    if (!hooked) {
      hooked = true;
      addEventListener('pagehide', flush);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
    }
    if (queue.length >= 20) flush();
    else if (!timer) timer = setTimeout(flush, 8000);
  } catch {}
}

/** Opt-out also forgets the device id. */
export function forgetAnalyticsIds() {
  try {
    localStorage.removeItem(VID);
    sessionStorage.removeItem(SID);
    queue = [];
  } catch {}
}
