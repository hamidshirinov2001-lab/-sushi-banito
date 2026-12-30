/* STAGING ONLY — never merge into main.
 * Answers the site's database calls with test data on the preview's own address: nothing here can reach the production
 * database. Test orders are kept in this preview's own Durable Object (staging/worker.mjs), so a customer and an operator
 * can be tested on two devices. What is typed as name, phone and address is NOT stored. The rules follow the real SQL
 * functions (supabase/phase4 and phase5, tested separately on a local PostgreSQL); three numbers trigger the error paths:
 *   +994 50 000 00 99  has ordered before  → the first-order promo is refused
 *   +994 50 000 00 98  the branch is closed
 *   +994 50 000 00 97  too many attempts */
import products from './products.mjs';
import defaultConfig from './cake-config.mjs';
import { bakuDay, cakeProblem, countCake, eligible, fitProblem, priceCake, typeName, azDate } from './cake-rules.mjs';

// the 38 zones and fees of the site (same as src/data/delivery.ts)
const slug = (t) => t.toLowerCase().replace(/ə/g, 'e').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const FEES = { 0: 'Həzi Aslanov,Əhmədli,Xalqlar Dostluğu,Neftçilər,Qara Qarayev,Köhnə Günəşli,Naxımov,Gəncə prospekti,Naxçıvanski', 3: 'NZS,Babək,Keşlə,UPD,Zığ,Yeni Günəşli,Qaraçuxur,Razın,Koroğlu,Xətai,Ağ Şəhər,Dərnəgül,Heydər Əliyev prospekti,Bülbülə,Sabunçu', 4: 'Əmircan,Zabrat 1', 5: 'Hövsan,Köhnə Suraxanı,Balaxanı', 6: 'Zabrat 2', 7: 'Yeni Suraxanı,Binə', 8: 'Ramana,Məhəmmədli,Mərdəkan', 10: 'Buzovna,Bilgəh', 12: 'Nardaran' };
const free = Object.entries(FEES).flatMap(([fee, names]) => names.split(',').map((n) => [slug(n), n, Number(fee)]));
const zones = free.map(([id, name, fee], sort) => ({ id, name, fee, active: true, sort }));
const branches = [['hezi-aslanov', 'Sushi Banito – Həzi Aslanov'], ['yasamal', 'Sushi Banito – Yasamal']].map(([id, name]) => ({
  id, name, address: 'SINAQ ünvanı', phone: '+000', whatsapp: '000000000000', hours: '', coverage: '', zone_ids: [], available: true, is_placeholder: true, open_time: null, close_time: null,
}));
const HOME = { banners: [], instagram: '@sushibanito.az', promo: 'BANITO10' };
/** marks, promotional prices and their end typed in the test admin: kept in this preview only */
const FIELDS = ['is_bestseller', 'promo_price', 'promo_until', 'badges'];
const menu = (db) => products.map((p) => ({ active: true, updated_at: db.products?.[p.id]?.at ?? '1', ...p, ...db.products?.[p.id]?.set }));
/** the same rule as supabase/phase6/migration.sql */
const running = (x) => x.promo_price > 0 && !(x.promo_until && Date.parse(x.promo_until) <= Date.now());
const charged = (x) => (running(x) ? Number(x.promo_price) : x.price);
const homeConfig = (db) => { const h = db.settings?.home ?? HOME; return { banners: (h.banners ?? []).filter((b) => b.active === true && String(b.title || '').trim()).map(({ active, ...b }) => b), instagram: h.instagram ?? null, promo: String(h.promo || '').trim().toUpperCase() === 'BANITO10' ? { code: 'BANITO10', type: 'percent', value: 10, min_order: 20, first_order_only: true, expires_at: null } : null }; };
const round = (n) => Math.round(n * 100) / 100;
const fail = (m) => { throw new Error(m); };

const promo = (code, subtotal) => String(code || '').trim().toUpperCase() === 'BANITO10' && subtotal >= 20;

const cakeMenu = (db) => Object.fromEntries(menu(db).map((p) => [p.id, { ...p, promoPrice: running(p) ? Number(p.promo_price) : null, promo_price: running(p) ? Number(p.promo_price) : null }]));
/** same refusals as the SQL function cake_quote(); that one is tested on a real PostgreSQL */
function cakeLines(c, cakeConfig, byId) {
  const d = { ...c, items: (c.items || []).map((i) => ({ productId: i.product_id, qty: Number(i.qty) })) };
  if (d.items.some((i) => !Number.isInteger(i.qty) || i.qty < 1)) fail('cake_quantity');
  const wrong = d.items.find((i) => !eligible(byId[i.productId], cakeConfig));
  if (wrong) fail(`cake_product:${wrong.productId}`);
  const n = countCake(d.items, byId, cakeConfig);
  if (!n.enough) fail('cake_minimum');
  if (fitProblem(d, n.pieces, cakeConfig)) fail('cake_capacity');
  if (cakeProblem(d, byId, cakeConfig)) fail('cake_date');
  if (!/^[0-9a-f-]{36}$/i.test(c.ref || '')) fail('cake_ref');
  const q = priceCake(d, byId, cakeConfig), group = 'Sushi tortu';
  return {
    lines: [
      ...d.items.map((i) => { const x = byId[i.productId], u = x.promo_price ?? x.price; return { name: x.name, qty: i.qty, unit_price: u, line_total: round(u * i.qty), group, pieces: x.pieces * i.qty }; }),
      { name: 'Sushi tortunun hazırlanması', qty: 1, unit_price: q.fee, line_total: q.fee, group, pieces: 0 },
      ...q.decorations.map((x) => ({ name: `Bəzək: ${x.name}`, qty: 1, unit_price: x.price, line_total: x.price, group, pieces: 0 })),
    ],
    extra: q.fee + q.decorationTotal,
    row: {
      config_ref: c.ref, design: { type: c.type, shape: c.type === 'custom' ? c.shape : 'round', pattern: c.pattern, plate: c.plate, base: c.base, theme: c.theme },
      items: d.items.map((i) => { const x = byId[i.productId], u = x.promo_price ?? x.price; return { product_id: x.id, name: x.name, category: x.category, visual: x.visual, qty: i.qty, unit_price: u, pieces: x.pieces * i.qty, line_total: round(u * i.qty) }; }),
      decorations: q.decorations, occasion: c.occasion, event_date: d.date, event_time: d.time || null, inscription: c.inscription || null, notes: c.notes || null,
      pieces: n.pieces, product_total: q.products, service_fee: q.fee, decoration_total: q.decorationTotal, total: q.total, needs_change: false, staff_note: null,
      payment_status: 'none', payment_info: null, paid_at: null, confirmed_at: null, confirmed_date: null, confirmed_time: null, price_adjustment: 0, price_note: null,
    },
    note: `Sushi tortu: ${typeName(d)}, ${azDate(d.date)}${d.time ? `, saat ${d.time}` : ''}`,
  };
}

function placeOrder(p, db) {
  const again = db.orders.find((o) => p.client_ref && o.client_ref === p.client_ref);
  if (again) return { ...again, order_id: again.id, duplicate: true };
  const phone = String(p.phone || '').replace(/\D/g, '').slice(-9);
  if (!/^\d{9}$/.test(phone)) fail('invalid_phone');
  if (String(p.name || '').trim().length < 2) fail('invalid_name');
  if (String(p.address || '').trim().length < 4) fail('invalid_address');
  if (!p.items?.length && !p.cake) fail('empty_order');
  if (phone === '500000097') fail('rate_limited');
  const zone = zones.find((z) => z.id === p.zone_id) ?? fail('invalid_zone');
  const branch = branches.find((b) => b.id === p.branch_id) ?? fail('invalid_branch');
  if (phone === '500000098') fail('branch_closed');
  const cake = p.cake ? cakeLines(p.cake, config(db), cakeMenu(db)) : null;
  if (cake && db.orders.some((o) => o.cake?.config_ref === p.cake.ref)) fail('cake_duplicate');
  const items = (p.items ?? []).map((i) => {
    const x = menu(db).find((q) => q.id === i.product_id) ?? fail(`invalid_product:${i.product_id}`);
    const qty = Math.max(1, Math.min(50, Number(i.qty) || 1));
    return { name: x.name, qty, unit_price: charged(x), line_total: round(charged(x) * qty), group: i.group_label ?? null, pieces: x.category === 'drinks' ? 0 : x.pieces * qty };
  });
  if (cake) items.push(...cake.lines);
  const subtotal = round(items.reduce((s, i) => s + i.line_total, 0));
  if (p.promo_code && phone === '500000099') fail('promo_not_eligible');
  const discount = promo(p.promo_code, subtotal - (cake?.extra ?? 0)) ? round((subtotal - (cake?.extra ?? 0)) * 0.1) : 0;
  const now = new Date().toISOString(), id = crypto.randomUUID();
  const o = {
    id, client_ref: p.client_ref ?? null, track_token: crypto.randomUUID(), order_number: (db.seq = (db.seq ?? 9000) + 1), status: 'new', status_times: { new: now }, created_at: now, updated_at: now,
    customer_name: 'SINAQ', phone: '+000000000000', address: 'SINAQ', apartment: null, zone_id: zone.id, zone_name: zone.name, branch_id: branch.id, payment: p.payment || 'cash',
    subtotal, discount, delivery_fee: zone.fee, total: round(subtotal - discount + zone.fee), pieces: items.reduce((s, i) => s + i.pieces, 0), promo_code: discount ? 'BANITO10' : null, notes: cake?.note ?? null, items,
    cake: cake ? { id: crypto.randomUUID(), order_id: id, created_at: now, updated_at: now, ...cake.row } : null,
  };
  db.orders.unshift(o);
  db.orders.length = Math.min(db.orders.length, 200);
  return { ...o, order_id: id };
}

/* ---------------------------------------------------------------- phase 5: the same order of steps as supabase/phase5/migration.sql */
const config = (db) => { const c = db.settings?.sushi_cake ?? defaultConfig; return { ...c, fee: Math.min(1000, Math.max(0, Number(c.fee ?? 20))), lead_days: Math.max(2, Number(c.lead_days) || 2) }; };
const SAFE = 'SINAQDIR, PUL GÖNDƏRMƏYİN.';
const payInfo = (db) => db.settings?.cake_payment ?? { info: `${SAFE}\nHəqiqi ödəniş məlumatı burada görünəcək.` };
const safe = (t) => (t.includes(SAFE) ? t : `${SAFE}\n${t}`);
function statusOk(c, s) {
  if (!c || s === 'cancelled') return null;
  if (s === 'new') return c.confirmed_at ? 'cake_state' : null;
  if (!c.confirmed_at) return 'cake_unconfirmed';
  if (s === 'confirmed') return c.payment_status !== 'awaiting' ? 'cake_state' : null;
  return c.payment_status !== 'paid' ? 'cake_unpaid' : null;
}
function setStatus(o, s) {
  if (o.status === s) return;
  const no = statusOk(o.cake, s);
  if (no) fail(no);
  o.status = s;
  o.updated_at = new Date().toISOString();
  o.status_times = { ...o.status_times, [s]: o.updated_at };
}
function confirmCake(a, db) {
  const o = db.orders.find((x) => x.id === a.p_order), c = o?.cake ?? fail('cake_missing');
  if (!['new', 'confirmed'].includes(o.status) || !['none', 'awaiting'].includes(c.payment_status)) fail('cake_state');
  if (!branches.some((b) => b.id === a.p_branch)) fail('invalid_branch');
  if (!a.p_date || a.p_date < bakuDay() || a.p_date > bakuDay(365) || a.p_date < bakuDay(config(db).lead_days, Date.parse(o.created_at))) fail('cake_date');
  const total = Number(a.p_total), info = String(a.p_info ?? '').trim().slice(0, 600);
  if (!(total > o.delivery_fee) || total > 10000 || round(total) !== total) fail('cake_price');
  if (!info) fail('cake_payment_info');
  const base = round(o.subtotal - c.price_adjustment), adj = round(total - (base - o.discount + o.delivery_fee)), now = new Date().toISOString();
  o.items = o.items.filter((i) => i.name !== 'Qiymət düzəlişi');
  if (adj) o.items.push({ name: 'Qiymət düzəlişi', qty: 1, unit_price: adj, line_total: adj, group: 'Sushi tortu', pieces: 0 });
  Object.assign(c, { confirmed_at: c.confirmed_at ?? now, updated_at: now, confirmed_date: a.p_date, confirmed_time: a.p_time || null, price_adjustment: adj, price_note: adj ? String(a.p_note || '').trim().slice(0, 200) || null : null, payment_info: safe(info), payment_status: 'awaiting', needs_change: false });
  Object.assign(o, { branch_id: a.p_branch, payment: 'online', subtotal: round(base + adj), total, notes: String(o.notes || '').replace(/^(Sushi tortu: .*?), \d.*$/, `$1, ${azDate(a.p_date)}${a.p_time ? `, saat ${a.p_time}` : ''} (təsdiqlənib)`) });
  setStatus(o, 'confirmed');
  return { status: 'confirmed', payment_status: 'awaiting', total };
}
function payCake(a, db) {
  const o = db.orders.find((x) => x.id === a.p_order), c = o?.cake ?? fail('cake_missing'), now = new Date().toISOString();
  const next = a.p_status === 'paid' && c.payment_status === 'awaiting' && o.status === 'confirmed' ? 'preparing'
    : a.p_status === 'awaiting' && c.payment_status === 'paid' && o.status === 'preparing' ? 'confirmed'
    : a.p_status === 'refunded' && c.payment_status === 'paid' && o.status === 'cancelled' ? 'cancelled' : fail('cake_state');
  Object.assign(c, { payment_status: a.p_status, updated_at: now, paid_at: a.p_status === 'paid' ? now : a.p_status === 'awaiting' ? null : c.paid_at });
  setStatus(o, next);
  return { status: next, payment_status: a.p_status };
}
function trackOrder(token, db) {
  const o = db.orders.find((x) => x.track_token === token);
  if (!o) return null;
  const c = o.cake, b = branches.find((x) => x.id === o.branch_id);
  if (o.status === 'cancelled') return { order_number: o.order_number, status: o.status, created_at: o.created_at, cancelled_at: o.status_times.cancelled, ...(c ? { cake: { payment_status: c.payment_status } } : {}) };
  const { client_ref, track_token, id, phone, cake, ...pub } = o;
  return {
    ...pub, branch: b.name, branch_phone: b.phone,
    ...(c ? { cake: { payment_status: c.payment_status, confirmed_at: c.confirmed_at, paid_at: c.paid_at, price_note: c.price_note, date: c.confirmed_date ?? c.event_date, time: (c.confirmed_at ? c.confirmed_time : c.event_time) ?? '', payment_info: o.status === 'confirmed' && c.payment_status === 'awaiting' ? c.payment_info : null } } : {}),
  };
}

const rpcs = {
  log_events: () => null,
  cake_config: (a, db) => config(db),
  home_config: (a, db) => homeConfig(db),
  /** /staging-check/home/: the page as it is with the real data, or filled with clearly marked sample data */
  staging_home: (a, db) => {
    db.products = {}; (db.settings ??= {}).home = HOME;
    if (!a.demo) return 'real';
    const at = new Date().toISOString(), S = 'https://kpttcgalgkrdpsstgoml.supabase.co/storage/v1/object/public/product-images/products/';
    const put = (id, set) => (db.products[id] = { at, set });
    put('seed-super-large-set', { is_bestseller: true }); put('mx65kougprn3y', { is_bestseller: true }); put('mx3ufc1s0ziey', { is_bestseller: true, promo_price: 24.65 });
    put('seed-extra-large-set', { is_bestseller: true, promo_price: 42.5 }); put('mx4wp75wjkgj4', { promo_price: 6.8, promo_until: new Date(Date.now() + 3 * 864e5).toISOString() });
    db.settings.home = { instagram: '@sushibanito.az', promo: 'BANITO10', banners: [{ id: 'sinaq', active: true, title: 'NÜMUNƏ banner', text: 'Bu mətn və bu səhifədəki endirimlər yalnız sınaqdır. Real kampaniyanı admin paneldə özünüz yazırsınız.', button: 'Setlərə bax', href: '/menu/?cat=sets', imageUrl: S + 'seed-super-large-set-1797530768043.png', imageMeta: null }] };
    return 'demo';
  },
  check_promo: (a) => (promo(a.p_code, a.p_subtotal) ? { valid: true, type: 'percent', value: 10, min_order: 20, first_order_only: true } : { valid: false }),
  place_order: (a, db) => placeOrder(a.payload, db),
  track_order: (a, db) => trackOrder(a.p_token, db),
  track_lookup: () => null,
  cake_confirm: confirmCake,
  cake_payment: payCake,
};

const bare = ({ cake, items, ...o }) => o;
/** the few reads and writes of the admin panel */
function table(name, method, q, body, db) {
  const eq = (k) => q.get(k)?.replace(/^eq\./, '');
  if (method === 'PATCH') {
    if (name === 'settings' && ['sushi_cake', 'cake_payment', 'home'].includes(eq('key'))) { (db.settings ??= {})[eq('key')] = eq('key') === 'cake_payment' ? { info: safe(String(body.value?.info ?? '')) } : body.value; return [{ key: eq('key') }]; }
    if (name === 'products') { const id = eq('id'), old = menu(db).find((p) => p.id === id) ?? fail('not found'); (db.products ??= {})[id] = { at: new Date().toISOString(), set: { ...db.products[id]?.set, ...Object.fromEntries(FIELDS.filter((k) => k in body).map((k) => [k, body[k]])) } }; return [{ id: old.id }]; }
    if (name === 'orders') { setStatus(db.orders.find((o) => o.id === eq('id')) ?? fail('not found'), body.status); return []; }
    if (name === 'cake_orders') { const c = db.orders.find((o) => o.cake?.id === eq('id'))?.cake ?? fail('not found'); for (const k of ['needs_change', 'staff_note']) if (k in body) c[k] = body[k]; c.updated_at = new Date().toISOString(); return []; }
    return null;
  }
  if (method !== 'GET') return null;
  if (name === 'products') return menu(db);
  if (name === 'delivery_zones') return zones;
  if (name === 'branches') return branches;
  if (name === 'admins') return [{ user_id: 'staging' }];
  if (name === 'settings') { const v = { sushi_cake: config(db), cake_payment: payInfo(db), home: db.settings?.home ?? HOME }[eq('key')]; return v ? [{ key: eq('key'), value: v }] : []; }
  if (name === 'cake_orders') return db.orders.filter((o) => o.cake).map((o) => ({ ...o.cake, orders: bare(o) }));
  if (name === 'orders') {
    const st = q.get('status'), want = st?.startsWith('in.') ? st.slice(4, -1).split(',').map((x) => x.replaceAll('"', '')) : st ? [eq('status')] : null;
    return db.orders.filter((o) => (!want || want.includes(o.status)) && (!q.get('branch_id') || o.branch_id === eq('branch_id')))
      .map((o) => ({ ...bare(o), cake_orders: o.cake, order_items: o.items.map((i, n) => ({ id: n, product_name: i.name, qty: i.qty, unit_price: i.unit_price, line_total: i.line_total, group_label: i.group })) }));
  }
  return null;
}

/** Changes `db` ({ seq, orders, settings }) in place. @returns {{status:number, body:string}} */
export function answer(path, { method = 'GET', args = null, query = new URLSearchParams(), db = { orders: [] } } = {}) {
  db.orders ??= [];
  try {
    const f = path.startsWith('rpc/') ? rpcs[path.slice(4)] : null;
    if (f) return { status: 200, body: JSON.stringify(f(args || {}, db) ?? null) };
    const t = path.startsWith('rpc/') ? null : table(path, method, query, args, db);
    if (t) return { status: 200, body: JSON.stringify(t) };
    return { status: 404, body: JSON.stringify({ message: 'Bu bölmə sınaq saytında yoxdur' }) };
  } catch (e) {
    return { status: 400, body: JSON.stringify({ code: 'P0001', message: e.message }) };
  }
}
