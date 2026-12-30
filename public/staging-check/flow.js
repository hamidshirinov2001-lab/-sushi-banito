/* STAGING ONLY: a customer and an operator go through the whole cake flow on the real pages, for both branches. Test backend only; outside links are never opened. */
const out = document.getElementById('o'), st = document.getElementById('st'), zz = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0; const errs = [];
const ok = (n, c, x) => { if (!c) bad++; out.textContent += `${c ? 'PASS' : 'FAIL'} ${n}${c || x === undefined ? '' : ' :: ' + x}\n`; };
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { let v; try { v = f(); } catch {} if (v) return v; if (Date.now() - t > ms) throw new Error('timeout ' + f); await zz(60); } };
const day = (n) => new Date(Date.now() + 4 * 36e5 + n * 864e5).toISOString().slice(0, 10);
function frame(W, H) {
  const el = document.createElement('iframe'); el.width = W; el.height = H; document.getElementById('f').append(el);
  const p = {
    get w() { return el.contentWindow; }, get d() { return el.contentDocument; }, get t() { return p.d.querySelector('main')?.innerText ?? ''; },
    hook() { if (p.w.__h) return; p.w.__h = 1; p.w.confirm = (m) => { p.asked = m; return true; }; p.w.open = () => null; p.w.addEventListener('error', (e) => e.message && errs.push(e.message)); p.d.addEventListener('click', (e) => { const a = e.target.closest?.('a'); if (a && a.origin !== location.origin) e.preventDefault(); }, true); },
    async open(u) { el.src = u; await zz(300); await until(() => p.d.readyState === 'complete' && p.w.location.href !== 'about:blank'); p.hook(); await zz(1200); },
    btn: (t) => [...p.d.querySelectorAll('button')].find((b) => (t instanceof RegExp ? t.test(b.textContent.trim()) : b.textContent.trim() === t)),
    async click(t) { (await until(() => { const b = p.btn(t); return b && !b.disabled && b; })).click(); await zz(400); },
    label: (t) => { const l = [...p.d.querySelectorAll('label')].find((x) => x.textContent.startsWith(t) && x.htmlFor); return p.d.getElementById(l.htmlFor); },
    set(e, v) { const P = { SELECT: 'HTMLSelectElement', TEXTAREA: 'HTMLTextAreaElement' }[e.tagName] ?? 'HTMLInputElement'; Object.getOwnPropertyDescriptor(p.w[P].prototype, 'value').set.call(e, v); e.dispatchEvent(new p.w.Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); },
    side: () => p.d.documentElement.scrollWidth - p.d.documentElement.clientWidth,
  };
  return p;
}
(async () => {
  try {
    out.textContent = 'VERSION ' + (await (await fetch('/staging-check/version.json')).text()) + '\n';
    const cat = await (await fetch('/rest/v1/products')).json(), roll = cat.find((p) => p.name === 'Filadelfiya roll'), rpc = async (n, a) => { const r = await fetch('/rest/v1/rpc/' + n, { method: 'POST', body: JSON.stringify(a) }); return { s: r.status, b: await r.json() }; };
    const m = frame(390, 844), a = frame(1100, 900);
    await a.open('/staging-admin/'); await until(() => a.w.location.pathname === '/admin/' && a.btn('Sushi tortları')); a.hook(); await a.click('Sushi tortları'); await until(() => a.btn(/^Təsdiq gözləyir \(/));
    const show = async (g, no) => { await a.click(new RegExp('^' + g + ' \\(')); const row = await until(() => [...a.d.querySelectorAll('button[aria-expanded]')].find((b) => b.textContent.includes('№' + no))); if (row.getAttribute('aria-expanded') === 'false') row.click(); await zz(700); };
    for (const [name, id, other] of [['Həzi Aslanov', 'hezi-aslanov', 'yasamal'], ['Yasamal', 'yasamal', 'yasamal']]) {
      const T = name + ': ';
      const design = { ref: crypto.randomUUID(), type: 'classic', shape: 'round', pattern: 'rings', plate: 'slate', base: 'burgundy', theme: 'birthday', items: [{ productId: roll.id, qty: 7 }], decorations: ['candles', 'lettering', 'ornaments'], occasion: 'birthday', date: day(1), time: '18:00', inscription: 'SINAQ', notes: '' };
      localStorage.setItem('banito-cart-v1', JSON.stringify({ state: { lines: [{ key: 'c', type: 'cake', qty: 1, design }], promo: null, zoneId: 'nzs', branchId: id }, version: 0 }));
      await m.open('/checkout/'); await until(() => m.d.querySelector('#name')); m.set(m.d.querySelector('#name'), 'SINAQ'); m.set(m.d.querySelector('#phone'), '+994500000011'); m.set(m.d.querySelector('#address'), 'SINAQ 1'); await zz(300);
      ok(T + 'no payment method is asked', !m.t.includes('Kuryerə nağd') && m.t.includes('İndi heç nə ödəmirsiniz')); await m.click('Sorğunu göndər'); await until(() => /Tarix ən tezi/.test(m.t)); ok(T + 'tomorrow is refused (2 days)', true);
      design.date = day(2); localStorage.setItem('banito-cart-v1', JSON.stringify({ state: { lines: [{ key: 'c', type: 'cake', qty: 1, design }], promo: null, zoneId: 'nzs', branchId: id }, version: 0 }));
      await m.open('/checkout/'); await until(() => m.d.querySelector('#name')); m.set(m.d.querySelector('#name'), 'SINAQ'); m.set(m.d.querySelector('#phone'), '+994500000011'); m.set(m.d.querySelector('#address'), 'SINAQ 1'); await zz(300); await m.click('Sorğunu göndər');
      await until(() => m.w.location.pathname.startsWith('/track') && m.t.includes('Sorğunuz operatora çatdı')); const no = m.t.match(/№(\d+)/)[1];
      ok(T + 'sum: 56 rolls + 20 preparation + 3 + 4 + 6 decorations + 3 delivery = 92', m.t.includes('92.00') && ['Şamlar', 'Yazı lövhəsi', 'Bayram bəzəkləri'].every((x) => m.t.includes(x)) && !m.t.includes('topper'), m.t.slice(-700));
      ok(T + 'request №' + no + ' waits for the operator, no payment', m.t.includes('Hələ ödəniş lazım deyil') && !m.t.includes('PUL GÖNDƏR') && m.side() <= 0);
      await a.click('Yenilə'); await show('Təsdiq gözləyir', no); const o = (await (await fetch('/rest/v1/orders')).json()).find((x) => String(x.order_number) === no);
      ok(T + 'payment before confirmation is refused', !a.btn('Ödənişi təsdiqlə') && (await rpc('cake_payment', { p_order: o.id, p_status: 'paid' })).b.message === 'cake_state');
      a.set(a.label('Filial'), other); a.set(a.label('Yekun məbləğ'), '90'); await zz(200); a.set(a.label('Qiymət düzəlişi'), 'Sınaq düzəlişi'); await zz(200); await a.click('Sifarişi təsdiqlə'); await until(() => !a.btn(/^Təsdiq gözləyir \(1/) && a.btn(/^Ödəniş gözləyir \([1-9]/));
      m.d.dispatchEvent(new m.w.Event('visibilitychange')); await until(() => m.t.includes('Ödəniş: 90.00')); ok(T + 'after confirmation: payment details, branch, final price', m.t.includes('PUL GÖNDƏRMƏYİN') && m.t.includes('Yasamal') && m.t.includes('Operator təsdiqlədi') && m.t.includes('Ödəniş gözlənilir') && m.side() <= 0);
      const pre = await fetch('/rest/v1/orders?id=eq.' + o.id, { method: 'PATCH', body: '{"status":"preparing"}' }); ok(T + 'preparation before payment is refused', pre.status === 400 && (await pre.json()).message === 'cake_unpaid');
      await show('Ödəniş gözləyir', no); await a.click('Ödənişi təsdiqlə'); await until(() => a.btn(/^Hazırlanır \([1-9]/)); m.d.dispatchEvent(new m.w.Event('visibilitychange')); await until(() => m.t.includes('Hazırlanma mərhələsində')); ok(T + 'payment confirmed → preparation', m.t.includes('Ödəniş təsdiqləndi') && !m.t.includes('PUL GÖNDƏR'));
      for (const [g, b] of [['Hazırlanır', 'Tort hazırdır'], ['Hazırlanır', 'Kuryerə verildi'], ['Hazırlanır', 'Çatdırıldı']]) { await show(g, no); await a.click(b); await zz(500); }
      m.d.dispatchEvent(new m.w.Event('visibilitychange')); await until(() => m.t.includes('Son vəziyyət')); ok(T + 'delivered', true);
    }
  } catch (e) { ok('finished', false, String(e.stack || e).slice(0, 400)); }
  ok('no page errors', !errs.length, [...new Set(errs)].join(' | '));
  st.textContent = (bad ? 'FINISHED WITH FAILURES ' : 'FINISHED ALL PASS ') + bad;
})();
