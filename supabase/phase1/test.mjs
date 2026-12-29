// Phase 1 database tests. Run ONLY against a throwaway local database that has schema.sql, storage_6_2.sql, fix_check_promo_7_0.sql, local_parity.sql, migration.sql:
//   PGHOST=127.0.0.1 PGPORT=5544 PGUSER=postgres PGDATABASE=t1 node test.mjs      (needs the "pg" package)
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
const pg = createRequire(process.env.PG_FROM || import.meta.url)('pg');
if (!['127.0.0.1', 'localhost'].includes(process.env.PGHOST)) throw new Error('local database only');
const pool = new pg.Pool({ max: 30 });
const q = async (s, a) => (await pool.query(s, a)).rows;
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x); };
const reset = () => q('truncate rate_limits');
const order = async (o = {}) => {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role anon');
    await c.query("select set_config('request.headers', $1, true)", [JSON.stringify({ 'x-real-ip': randomUUID() })]);
    const r = await c.query('select place_order($1) r', [{ name: 'Test', phone: '+994500000001', address: 'Test 1', zone_id: 'z', branch_id: 'a', items: [{ product_id: 'p1', qty: 3 }], client_ref: randomUUID(), ...o }]);
    await c.query('commit'); return r.rows[0].r;
  } catch (e) { await c.query('rollback'); return { error: e.message }; } finally { c.release(); }
};
const sync = async (rows) => { const c = await pool.connect(); try { await c.query('begin'); await c.query('set local role service_role'); await c.query('select ops_sync_products($1)', [JSON.stringify(rows)]); await c.query('commit'); } finally { c.release(); } };
await q("insert into delivery_zones(id,name,fee,active) values('z','Z',0,true) on conflict do nothing");
await q("insert into branches(id,name,available) values('a','A',true),('b','B',true),('off','Off',false) on conflict do nothing");
await q("insert into promo_codes(code,type,value,min_order,active,first_order_only) values('BANITO10','percent',10,20,true,true),('HER5','percent',5,0,true,false) on conflict do nothing");
await q("insert into products(id,name,category,pieces,price,description,image_url,badges,is_bestseller,source,visual) values('p1','Roll','rolls',8,10,'Sayt təsviri','/img.webp','{popular}',true,'ops','maki'),('p2','Cola','drinks',0,3,'','/c.webp','{}',false,'ops','drink') on conflict do nothing");

console.log('\nBUG 1 — quantity');
for (const n of [0, 1]) { await q('update products set pieces=$1 where id=$2', [n, 'p1']); const r = (await q("select pieces,image_url from products where id='p1'"))[0]; ok(`pieces ${n} saved, image kept`, r.pieces === n && r.image_url === '/img.webp'); }
ok('negative rejected by the database', await q("update products set pieces=-1 where id='p1'").then(() => false, () => true));
await q("update products set pieces=8 where id='p1'");

console.log('\nBUG 2 — sync');
const P = { id: 'p1', name: 'Roll', category: 'rolls', pieces: 8, price: 10, visual: 'set', active: true, in_builder: true, sort: 1 };
const C = { id: 'p2', name: 'Cola', category: 'drinks', pieces: 0, price: 3, visual: 'drink' };
const get = async () => (await q("select * from products where id='p1'"))[0];
for (const [n, d] of [['empty', ''], ['null', null], ['spaces', '   '], ['missing', undefined]]) { await sync([{ ...P, description: d }, C]); ok(`existing description kept, incoming ${n}`, (await get()).description === 'Sayt təsviri'); }
await sync([{ ...P, name: 'Roll 2', price: 12.5, pieces: 0, description: 'Proqram təsviri' }, C]);
let r = await get();
ok('valid incoming description is used', r.description === 'Proqram təsviri');
ok('name, price and quantity 0 synced', r.name === 'Roll 2' && Number(r.price) === 12.5 && r.pieces === 0);
ok('image, bestseller, badges, visual unchanged', r.image_url === '/img.webp' && r.is_bestseller && r.badges[0] === 'popular' && r.visual === 'maki');
await sync([P, C]);

console.log('\nBUG 3 — lifecycle');
r = await order({ phone: '+994500000099' });
for (const [s, w] of [['sent', 'confirmed'], ['cooking', 'preparing'], ['ready', 'ready'], ['onway', 'on_the_way'], ['done', 'completed'], ['cancel', 'cancelled']]) {
  await q('select ops_set_statuses($1)', [JSON.stringify([{ id: r.order_id, status: s }])]);
  ok(`${s} -> ${w}`, (await q('select status from orders where id=$1', [r.order_id]))[0].status === w);
}

console.log('\nBUG 5 — first-order promo');
await reset();
r = await order({ promo_code: 'BANITO10' });
ok('new customer: 10% given', Number(r.discount) === 3, JSON.stringify([r.subtotal, r.discount]));
r = await order({ promo_code: 'BANITO10' });
ok('previous order: rejected with a clear code', r.error === 'promo_not_eligible', r.error);
ok('same number in another format: rejected', (await order({ promo_code: 'banito10', phone: '0500000001' })).error === 'promo_not_eligible');
ok('rejected attempts left no order', (await q("select count(*)::int n from orders where phone like '%500000001'"))[0].n === 1);
ok('same customer without the code: order accepted', (await order()).discount === 0);
await reset();
ok('unrestricted code still works for a returning customer', Number((await order({ promo_code: 'HER5' })).discount) === 1.5);
const st = ['new', 'confirmed', 'preparing', 'ready', 'on_the_way', 'completed', 'cancelled'];
for (const [i, s] of st.entries()) {
  const phone = `+99450000010${i}`; const o = await order({ phone });
  await q('update orders set status=$1 where id=$2', [s, o.order_id]);
  const x = await order({ phone, promo_code: 'BANITO10' });
  ok(`previous order "${s}": ${s === 'cancelled' ? 'still eligible' : 'not eligible'}`, s === 'cancelled' ? Number(x.discount) === 3 : x.error === 'promo_not_eligible', x.error || '');
}
let race = 0, wins = 0;
for (let k = 0; k < 25; k++) {
  const phone = `+9945010000${10 + k}`;
  const rs = await Promise.all([order({ phone, promo_code: 'BANITO10' }), order({ phone: phone.replace('+994', '0'), promo_code: 'BANITO10' })]);
  const w = rs.filter((x) => Number(x.discount) === 3).length; wins += w;
  if (w === 1 && rs.filter((x) => x.error === 'promo_not_eligible').length === 1) race++;
}
ok('two simultaneous requests, 25 rounds: one discount each', race === 25, `${race}/25`);
let same = 0;
for (let k = 0; k < 25; k++) {
  const phone = `+9945020000${10 + k}`, client_ref = randomUUID();
  const rs = await Promise.all([1, 2, 3].map(() => order({ phone, client_ref, promo_code: 'BANITO10' })));
  const n = (await q('select count(*)::int n from orders where client_ref=$1', [client_ref]))[0].n;
  if (n === 1 && rs.every((x) => x.order_id === rs[0].order_id && Number(x.discount) === 3)) same++;
}
ok('same idempotency key sent 3x at once, 25 rounds: one order, same answer', same === 25, `${same}/25`);
const c = await pool.connect();
await c.query("select set_config('request.headers', '{}', false)"); await c.query('set role anon');
r = (await c.query("select check_promo('BANITO10', 30) r")).rows[0].r;
ok('check_promo tells the site the code is first-order only', r.valid && r.first_order_only === true);
ok('anon cannot ask whether a number has ordered', await c.query("select has_previous_order('500000001', null)").then(() => false, () => true));
await c.query('reset role'); c.release();

console.log('\nBUG 6 — opening hours (Asia/Baku = UTC+4)');
const at = async (o, cl, baku) => (await q("select branch_is_open($1::time,$2::time,($3::timestamp at time zone 'Asia/Baku')) v", [o, cl, `2026-12-29 ${baku}`]))[0].v;
for (const [o, cl, t, w] of [['11:00', '23:00', '10:59:59', false], ['11:00', '23:00', '11:00', true], ['11:00', '23:00', '15:00', true], ['11:00', '23:00', '22:59:59', true], ['11:00', '23:00', '23:00', false], ['11:00', '23:00', '03:00', false],
  ['18:00', '02:00', '17:59', false], ['18:00', '02:00', '23:30', true], ['18:00', '02:00', '01:59', true], ['18:00', '02:00', '02:00', false], ['12:00', '00:00', '23:59', true], ['12:00', '00:00', '00:00', false], [null, null, '03:00', true]])
  ok(`${o ?? '—'}–${cl ?? '—'} at ${t}: ${w ? 'open' : 'closed'}`, (await at(o, cl, t)) === w);
await reset();
const rel = (h) => `((now() at time zone 'Asia/Baku') + interval '${h} hours')::time`;
await q(`update branches set open_time=${rel(-1)}, close_time=${rel(1)} where id='a'`);
await q(`update branches set open_time=${rel(1)}, close_time=${rel(2)} where id='b'`);
ok('open branch accepts the order', !!(await order({ phone: '+994500000201' })).order_id);
ok('closed branch refuses the order on the server', (await order({ phone: '+994500000202', branch_id: 'b' })).error === 'branch_closed');
ok('only one of the two times is refused', await q("update branches set close_time=null where id='a'").then(() => false, () => true));
await q('update branches set open_time=null, close_time=null');
ok('unconfirmed hours: order accepted as before', !!(await order({ phone: '+994500000202', branch_id: 'b' })).order_id);

console.log('\nBUG 7 — branch on the server');
const o7 = await order({ phone: '+994500000203', branch_id: 'b' });
ok('the order keeps the chosen branch', (await q('select branch_id from orders where id=$1', [o7.order_id]))[0].branch_id === 'b');
for (const b of ['off', 'nope', '']) ok(`branch "${b}" refused`, (await order({ phone: '+994500000204', branch_id: b })).error === 'invalid_branch');
console.log(`\n${bad ? bad + ' FAILED' : 'ALL PASS'}`);
await pool.end(); process.exit(bad ? 1 : 0);
