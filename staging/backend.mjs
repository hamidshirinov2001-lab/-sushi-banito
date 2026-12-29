/* STAGING ONLY — never merge into main.
 * Answers the site's database calls with test data on the preview's own address: nothing here can reach the production
 * database. Nothing is stored either: an order lives inside its own tracking link. The rules follow the real SQL
 * functions (which are tested separately on a local PostgreSQL); three phone numbers trigger the error paths:
 *   +994 50 000 00 99  has ordered before  → the first-order promo is refused
 *   +994 50 000 00 98  the branch is closed
 *   +994 50 000 00 97  too many attempts */
import products from './products.mjs';
import cakeConfig from './cake-config.mjs';
import { cakeProblem, countCake, eligible, fitProblem, priceCake, typeName, azDate } from './cake-rules.mjs';

const free = [['hezi-aslanov', 'Həzi Aslanov', 0], ['ehmedli', 'Əhmədli', 0], ['nzs', 'NZS', 3], ['hovsan', 'Hövsan', 5]];
const zones = free.map(([id, name, fee], sort) => ({ id, name, fee, active: true, sort }));
const branches = [['hezi-aslanov', 'Sushi Banito – Həzi Aslanov'], ['yasamal', 'Sushi Banito – Yasamal']].map(([id, name]) => ({
  id, name, address: 'SINAQ', phone: '+000', whatsapp: '000000000000', hours: 'SINAQ', coverage: 'SINAQ', zone_ids: [], available: true, is_placeholder: true, open_time: null, close_time: null,
}));
const round = (n) => Math.round(n * 100) / 100;
const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const dec = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))));
const fail = (m) => { throw new Error(m); };

const promo = (code, subtotal) => String(code || '').trim().toUpperCase() === 'BANITO10' && subtotal >= 20;

const byId = Object.fromEntries(products.map((p) => [p.id, { ...p, promoPrice: p.promo_price }]));
/** same refusals as the SQL function cake_quote(); that one is tested on a real PostgreSQL */
function cakeLines(c) {
  const d = { ...c, items: (c.items || []).map((i) => ({ productId: i.product_id, qty: Number(i.qty) })) };
  if (d.items.some((i) => !Number.isInteger(i.qty) || i.qty < 1)) fail('cake_quantity');
  const wrong = d.items.find((i) => !eligible(byId[i.productId], cakeConfig));
  if (wrong) fail(`cake_product:${wrong.productId}`);
  const n = countCake(d.items, byId, cakeConfig);
  if (!n.enough) fail('cake_minimum');
  if (fitProblem(d, n.pieces, cakeConfig)) fail('cake_capacity');
  if (cakeProblem(d, byId, cakeConfig)) fail('cake_date');
  const q = priceCake(d, byId, cakeConfig), group = 'Sushi tortu';
  return {
    lines: [
      ...d.items.map((i) => { const x = byId[i.productId], u = x.promo_price ?? x.price; return { name: x.name, qty: i.qty, unit_price: u, line_total: round(u * i.qty), group, pieces: x.pieces * i.qty }; }),
      { name: 'Sushi tortunun hazırlanması', qty: 1, unit_price: q.fee, line_total: q.fee, group, pieces: 0 },
      ...q.decorations.map((x) => ({ name: `Bəzək: ${x.name}`, qty: 1, unit_price: x.price, line_total: x.price, group, pieces: 0 })),
    ],
    extra: q.fee + q.decorationTotal,
    note: `Sushi tortu: ${typeName(d)}, ${azDate(d.date)}${d.time ? `, saat ${d.time}` : ''}`,
  };
}

function placeOrder(p) {
  const phone = String(p.phone || '').replace(/\D/g, '').slice(-9);
  if (!/^\d{9}$/.test(phone)) fail('invalid_phone');
  if (String(p.name || '').trim().length < 2) fail('invalid_name');
  if (String(p.address || '').trim().length < 4) fail('invalid_address');
  if (!p.items?.length && !p.cake) fail('empty_order');
  if (phone === '500000097') fail('rate_limited');
  const zone = zones.find((z) => z.id === p.zone_id) ?? fail('invalid_zone');
  const branch = branches.find((b) => b.id === p.branch_id) ?? fail('invalid_branch');
  if (phone === '500000098') fail('branch_closed');
  const cake = p.cake ? cakeLines(p.cake) : null;
  const items = (p.items ?? []).map((i) => {
    const x = products.find((q) => q.id === i.product_id) ?? fail(`invalid_product:${i.product_id}`);
    const qty = Math.max(1, Math.min(50, Number(i.qty) || 1));
    return { name: x.name, qty, unit_price: x.price, line_total: round(x.price * qty), group: i.group_label ?? null, pieces: x.category === 'drinks' ? 0 : x.pieces * qty };
  });
  if (cake) items.push(...cake.lines);
  const subtotal = round(items.reduce((s, i) => s + i.line_total, 0));
  if (p.promo_code && phone === '500000099') fail('promo_not_eligible');
  const discount = promo(p.promo_code, subtotal - (cake?.extra ?? 0)) ? round((subtotal - (cake?.extra ?? 0)) * 0.1) : 0;
  const o = { order_number: 9000 + (Date.now() % 1000), status: 'new', status_times: { new: new Date().toISOString() }, created_at: new Date().toISOString(), customer_name: 'SINAQ', address: 'SINAQ', apartment: null, zone_name: zone.name, branch: branch.name, branch_phone: branch.phone, payment: p.payment || 'cash', subtotal, discount, delivery_fee: zone.fee, total: round(subtotal - discount + zone.fee), pieces: items.reduce((s, i) => s + i.pieces, 0), promo_code: discount ? 'BANITO10' : null, notes: cake?.note ?? null, items };
  return { ...o, order_id: '00000000-0000-4000-8000-000000000000', track_token: enc(o) };
}

const tables = { products, delivery_zones: zones, branches };
const rpcs = {
  log_events: () => null,
  cake_config: () => cakeConfig,
  check_promo: (a) => (promo(a.p_code, a.p_subtotal) ? { valid: true, type: 'percent', value: 10, min_order: 20, first_order_only: true } : { valid: false }),
  place_order: (a) => placeOrder(a.payload),
  track_order: (a) => { try { return dec(a.p_token); } catch { return null; } },
  track_lookup: () => null,
};

/** @returns {{status:number, body:string}} for "products" or "rpc/place_order" */
export function answer(path, args) {
  try {
    const f = path.startsWith('rpc/') ? rpcs[path.slice(4)] : null;
    if (f) return { status: 200, body: JSON.stringify(f(args || {})) };
    if (tables[path]) return { status: 200, body: JSON.stringify(tables[path]) };
    return { status: 404, body: JSON.stringify({ message: 'staging: not available' }) };
  } catch (e) {
    return { status: 400, body: JSON.stringify({ code: 'P0001', message: e.message }) };
  }
}
