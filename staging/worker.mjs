/* STAGING ONLY (Cloudflare): /rest/v1/* → test backend, everything else → the static site, exactly as in production. */
import { DurableObject } from 'cloudflare:workers';
import { answer } from './backend.mjs';

const S = 'https://kpttcgalgkrdpsstgoml.supabase.co/storage/v1/object/public/product-images/products/';
const ORIGINAL = {
  mx64fbax1gcrp: S + 'mx64fbax1gcrp-1797530920228.png',
  'seed-extra-large-set': S + 'seed-extra-large-set-1797530790452.png',
  'seed-super-large-set': S + 'seed-super-large-set-1797530768043.png',
};

/** Test orders and test settings of this preview only; production has no such object. */
export class Staging extends DurableObject {
  async ask(path, method, args, search) {
    const db = (await this.ctx.storage.get('db')) ?? { orders: [] };
    const before = JSON.stringify(db);
    const r = answer(path, { method, args, query: new URLSearchParams(search), db });
    // a refused request changes nothing
    if (r.status === 200 && JSON.stringify(db) !== before) await this.ctx.storage.put('db', db);
    return r;
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), { pathname } = url;
    if (pathname.startsWith('/auth/v1/')) return new Response('{}', { headers: { 'content-type': 'application/json' } }); // no real sign-in here
    if (!pathname.startsWith('/rest/v1/')) return env.ASSETS.fetch(req);
    const args = ['POST', 'PATCH'].includes(req.method) ? await req.json().catch(() => ({})) : null;
    const r = await ctx.exports.Staging.getByName('main').ask(pathname.slice(9), req.method, args, url.search);
    // the check page can ask for the live situation: the original photo addresses (read only), without small copies
    if (pathname === '/rest/v1/products' && (req.headers.get('cookie') || '').includes('staging-photos=original')) {
      r.body = JSON.stringify(JSON.parse(r.body).map((p) => (ORIGINAL[p.id] ? { ...p, image_meta: null, image_url: ORIGINAL[p.id] } : p)));
    }
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  },
};
