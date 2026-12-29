/* STAGING ONLY (Cloudflare): /rest/v1/* → test backend, everything else → the static site, exactly as in production. */
import { answer } from './backend.mjs';

const S = 'https://kpttcgalgkrdpsstgoml.supabase.co/storage/v1/object/public/product-images/products/';
const ORIGINAL = {
  mx64fbax1gcrp: S + 'mx64fbax1gcrp-1797530920228.png',
  'seed-extra-large-set': S + 'seed-extra-large-set-1797530790452.png',
  'seed-super-large-set': S + 'seed-super-large-set-1797530768043.png',
};

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/rest/v1/')) return env.ASSETS.fetch(req);
    const r = answer(pathname.slice(9), req.method === 'POST' ? await req.json().catch(() => ({})) : null);
    // the check page can ask for the live situation: the original photo addresses (read only), without small copies
    if (pathname === '/rest/v1/products' && (req.headers.get('cookie') || '').includes('staging-photos=original')) {
      r.body = JSON.stringify(JSON.parse(r.body).map((p) => (ORIGINAL[p.id] ? { ...p, image_meta: null, image_url: ORIGINAL[p.id] } : p)));
    }
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  },
};
