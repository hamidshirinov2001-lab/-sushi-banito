/* STAGING ONLY. Opens the real pages in same-origin frames of a given width and reports. Orders go to the test backend only; outside links are never opened. */
const Q = new URLSearchParams(location.search), out = document.getElementById('o'), st = document.getElementById('st');
let bad = 0; const log = (s) => { out.textContent += s + '\n'; };
const ok = (n, c, x) => { if (!c) bad++; log(`${c ? 'PASS' : 'FAIL'} ${n}${x === undefined ? '' : ' :: ' + (typeof x === 'string' ? x : JSON.stringify(x))}`); };
const zz = (ms) => new Promise((r) => setTimeout(r, ms));
const HEAVY = /(mx64fbax1gcrp|seed-extra-large-set|seed-super-large-set)-\d+\.png/;
let fr, w, d, errs = [], net = [], hooks = [];
const until = async (f, ms = 12000) => { const t = Date.now(); for (;;) { let v; try { v = f(); } catch {} if (v) return v; if (Date.now() - t > ms) throw new Error('timeout: ' + f); await zz(40); } };
function hook() {
  if (w.__h) return; w.__h = 1; hooks.push(d.readyState);
  const e0 = w.console.error; w.console.error = (...a) => { errs.push('console.error ' + a.map(String).join(' ').slice(0, 200)); e0.apply(w.console, a); };
  w.addEventListener('error', (e) => errs.push((e.target?.src ? 'load failed ' + e.target.src : 'error ' + e.message).slice(0, 200)), true);
  w.addEventListener('unhandledrejection', (e) => errs.push('rejection ' + String(e.reason).slice(0, 200)));
  d.addEventListener('securitypolicyviolation', (e) => errs.push('CSP ' + e.violatedDirective + ' ' + e.blockedURI));
  w.open = (u) => { errs.push('window.open blocked ' + u); return null; };
  d.addEventListener('click', (e) => { const a = e.target.closest?.('a'); if (a && a.origin !== location.origin) { e.preventDefault(); errs.push('outside link blocked'); } }, true);
}
const collect = () => { try { for (const r of w.performance.getEntriesByType('resource')) if (r.responseStatus >= 400) net.push(r.responseStatus + ' ' + r.name); const n = w.performance.getEntriesByType('navigation')[0]; if (n?.responseStatus >= 400) net.push(n.responseStatus + ' ' + n.name); } catch {} };
async function open(path, W, H) {
  if (fr) { collect(); fr.remove(); }
  fr = document.createElement('iframe'); fr.width = W; fr.height = H; document.getElementById('f').append(fr); scrollTo(0, 0);
  fr.src = path; const t = Date.now();
  while (Date.now() - t < 15000) { w = fr.contentWindow; if (w && w.location.href !== 'about:blank') { d = w.document; if (d.documentElement) { hook(); break; } } await zz(0); }
  await until(() => d.readyState === 'complete'); await zz(1200);
}
const btn = (t, root = d) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === t || b.getAttribute('aria-label') === t);
const has = (t) => d.body.innerText.toLowerCase().includes(t.toLowerCase());
const set = (el, v) => { const P = el.tagName === 'SELECT' ? w.HTMLSelectElement : w.HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v); el.dispatchEvent(new w.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
const side = () => d.documentElement.scrollWidth - d.documentElement.clientWidth;
const heavy = () => [...new Set(w.performance.getEntriesByType('resource').map((r) => r.name).filter((n) => HEAVY.test(n)).map((n) => n.match(HEAVY)[1]))];
const photos = (m) => { document.cookie = 'staging-photos=' + m + '; path=/; max-age=' + (m ? 3600 : 0); };
const scrollAll = async () => { for (let y = 0; y < d.body.scrollHeight; y += 400) { w.scrollTo({ top: y, behavior: 'instant' }); await zz(60); } await zz(1200); };
const clean = () => { localStorage.clear(); sessionStorage.clear(); };

async function run(W, H) {
  const T = `${W}px `;
  log(`--- ${W}x${H}`); clean(); photos('');
  const cat = await (await fetch('/rest/v1/products')).json();
  for (const th of ['light', 'dark']) {
    localStorage.setItem('banito-theme', th); await open('/menu/', W, H);
    const n = d.querySelectorAll('article').length; await scrollAll();
    const br = [...d.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src);
    ok(T + 'menu ' + th + ': 83 products, right theme, no sideways scroll, no broken image', n === 83 && d.documentElement.dataset.theme === th && side() <= 0 && !br.length, [n, d.documentElement.dataset.theme, side(), br]);
  }
  const shown = [...d.querySelectorAll('article')].map((a) => a.querySelector('h3').textContent + '|' + a.querySelector('strong').textContent).sort();
  const want = cat.map((p) => p.name + '|' + p.price.toFixed(2) + ' ₼').sort();
  ok(T + 'all 83 names and prices equal the catalogue', cat.length === 83 && JSON.stringify(shown) === JSON.stringify(want));
  w.scrollTo(0, 0); const tabs = d.querySelector('[aria-label="Menyu bölmələri"]'), got = [];
  for (const [t, k] of [['Setlər', 36], ['Rollar', 20], ['İsti rollar', 5], ['Snacks', 13], ['Sous və içkilər', 14], ['Hamısı', 83]]) { btn(t, tabs).click(); await zz(500); got.push([t, d.querySelectorAll('article').length, k]); }
  ok(T + 'categories', got.every((g) => g[1] === g[2]), got.map((g) => g[0] + ' ' + g[1]).join(', '));
  clean(); await open('/menu/?cat=rolls', W, H);
  [...d.querySelectorAll('article h3 button')].find((b) => b.textContent.startsWith('Alaska')).click(); await until(() => d.querySelector('[role=dialog]')); await zz(500);
  const q = d.querySelector('[role=dialog]'), r = q.getBoundingClientRect();
  ok(T + 'product details', q.innerText.includes('Alaska roll') && q.innerText.includes('8.00') && q.innerText.includes('İllüstrasiya') && q.querySelector('img').currentSrc.includes('/thumbs/') && r.left >= 0 && r.right <= W + 1, q.querySelector('img').currentSrc.split('/').slice(-2).join('/'));
  btn('Artır', q).click(); await zz(150); btn('Artır', q).click(); await zz(150); q.querySelector('.btn-primary').click(); await zz(900);
  const cart = JSON.parse(localStorage.getItem('banito-cart-v1')).state.lines;
  const badge = [...d.querySelectorAll('header button')].find((b) => b.textContent.includes('Səbət'))?.textContent;
  ok(T + 'cart: 3 x 8.00', cart.length === 1 && cart[0].qty === 3 && /3$/.test(badge.trim()), badge);
  await open('/checkout/', W, H); await until(() => d.querySelector('#name'));
  ok(T + 'checkout fits the width', side() <= 0, side());
  set(d.querySelector('#name'), 'SINAQ'); set(d.querySelector('#address'), 'SINAQ 1'); set(d.querySelector('#zone'), 'nzs'); [...d.querySelectorAll('form button')].find((b) => b.textContent.includes('Yasamal')).click(); await zz(200);
  const promo = async () => { set(d.querySelector('input[aria-label="Promo kod"]'), 'BANITO10'); await zz(100); btn('Tətbiq et').click(); await until(() => has('Yalnız ilk sifariş üçün')); };
  const send = async (p) => { set(d.querySelector('#phone'), p); await zz(100); btn('Sifarişi təsdiqlə').click(); };
  await promo(); ok(T + 'promo BANITO10: 24.00 - 2.40 + 3.00 = 24.60', has('24.60') && has('2.40'));
  const e1 = errs.length;
  await send('+994500000099'); await until(() => has('yalnız ilk sifariş üçündür')); await zz(300);
  await send('+994500000098'); await until(() => has('hazırda bağlıdır')); await zz(300);
  await send('+994500000097'); await until(() => has('çox sifariş cəhdi')); await zz(300);
  ok(T + 'error messages: not first order, branch closed, too many attempts', true); const expected = errs.splice(e1); if (expected.length) log('   (console during the 3 deliberate errors: ' + expected.join(' | ') + ')');
  collect(); const n400 = net.filter((x) => x.startsWith('400') && x.includes('place_order')).length; net = net.filter((x) => !(x.startsWith('400') && x.includes('place_order'))); log('   deliberate 400 answers from the test backend: ' + n400);
  await promo(); await send('+994500000011'); await until(() => w.location.pathname.startsWith('/track') && has('24.60')); await zz(700);
  const wa = [...d.links].find((a) => a.href.includes('wa.me') && a.href.includes('text='));
  ok(T + 'test order and tracking page', /Sifariş №\d+/.test(d.body.textContent) && has('Yasamal') && has('NZS') && side() <= 0 && !!wa, 'WhatsApp link present, not pressed');
  w.performance.clearResourceTimings(); await open('/orders/', W, H); ok(T + 'order history', has('24.60'));
  const wide = []; for (const p of ['/', '/builder/', '/favorites/', '/track/', '/success/', '/admin/']) { await open(p, W, H); if (side() > 0) wide.push(p + ' ' + side()); if (d.body.innerText.length < 50) wide.push(p + ' empty'); }
  ok(T + 'other pages open and fit', !wide.length, wide);
  clean(); photos('original');
  const h = {}; for (const p of ['/', '/menu/', '/menu/?cat=rolls']) { await open(p, W, H); await zz(2000); h[p] = heavy(); }
  await open('/menu/', W, H); await scrollAll(); await zz(1500); const after = heavy().length;
  log(T + 'HEAVY original photos requested on open :: ' + JSON.stringify(h) + ' ; after scrolling the whole menu: ' + after);
  ok(T + 'heavy photos not requested early (home 0, menu 0 on phones / at most 1 on desktop), and still load on scroll', h['/'].length === 0 && h['/menu/'].length <= (W < 700 ? 0 : 1) && h['/menu/?cat=rolls'].length === 0 && after === 2);
  photos(''); clean();
}
(async () => {
  try {
    const v = await (await fetch('/staging-check/version.json')).json(); log('VERSION ' + JSON.stringify(v));
    const sizes = { 360: 740, 390: 844, 430: 932, 1440: 900 };
    for (const W of (Q.get('w') || '360,390,430,1440').split(',')) await run(+W, sizes[W] || 844);
    await open('/menu/', 390, 844); log('SCRIPTS ' + [...new Set([...d.scripts].map((s) => s.src.split('/').pop()).filter(Boolean))].sort().join(' '));
    for (const [p, s] of [['/', 200], ['/menu', 200], ['/admin/', 200], ['/checkout/', 200], ['/orders/', 200], ['/track/', 200], ['/yoxdur/', 404], ['/sitemap.xml', 200], ['/robots.txt', 200]]) { const r = await fetch(p); ok('route ' + p, r.status === s && (!/admin|checkout|orders|track/.test(p) || r.headers.get('cache-control') === 'no-store'), r.status + ' ' + new URL(r.url).pathname + ' ' + (r.headers.get('cache-control') || '')); }
  } catch (e) { ok('script finished', false, String(e.stack || e).slice(0, 500) + ' @ ' + w?.location.pathname + ' ' + d?.querySelector('[role=alert]')?.innerText); }
  collect();
  ok('no console errors, exceptions or CSP blocks (outside the deliberate errors)', !errs.length, [...new Set(errs)].slice(0, 12));
  ok('no failed network answers', !net.length, [...new Set(net)].slice(0, 12));
  log('listeners attached while page was: ' + JSON.stringify(hooks.reduce((a, x) => ({ ...a, [x]: (a[x] || 0) + 1 }), {})));
  st.textContent = (bad ? 'FINISHED WITH FAILURES ' : 'FINISHED ALL PASS ') + bad; fr?.remove();
})();
