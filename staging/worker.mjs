/* STAGING ONLY (Cloudflare): /rest/v1/* → test backend, everything else → the static site, exactly as in production. */
import { answer } from './backend.mjs';

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/rest/v1/')) return env.ASSETS.fetch(req);
    const r = answer(pathname.slice(9), req.method === 'POST' ? await req.json().catch(() => ({})) : null);
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  },
};
