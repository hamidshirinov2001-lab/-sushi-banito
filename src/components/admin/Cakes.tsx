'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { cx, fmtDate, money } from '@/lib/format';
import { azDate, bakuDay, BASES, DRAWN, flowError, payInfoDoubt, payInfoReady, PAYMENT_STATUS, GEOMETRY_RANGE, occasionName, PATTERNS, PLATE_NAME, THEMES, TYPE_INFO, typeName, type CakeConfig, type CakeDesign, type CakePayment } from '@/lib/cake';
import { CakePlan } from '@/components/cake/CakePlan';
import { CakePreview } from '@/components/cake/CakePreview';
import { ErrorNote, Panel, useQuery, type SB } from './shared';

/** The order's own status (orders.status) is used, so the operator's program, tracking and this list always agree. */
const STATUS: [string, string, string][] = [
  ['new', 'Təsdiq gözləyir', 'bg-sushi text-ink'],
  ['confirmed', 'Təsdiqləndi', 'bg-sky-400/20 text-sky-300'],
  ['preparing', 'Hazırlanır', 'bg-amber-400/20 text-amber-300'],
  ['ready', 'Hazırdır', 'bg-teal-400/20 text-teal-300'],
  ['on_the_way', 'Yoldadır', 'bg-violet-400/20 text-violet-300'],
  ['completed', 'Çatdırıldı', 'bg-emerald-400/20 text-emerald-300'],
  ['cancelled', 'Ləğv edildi', 'bg-shu/25 text-red-300'],
];
const statusOf = (s: string) => STATUS.find((x) => x[0] === s) ?? STATUS[0];
const PAY_CLS: Record<CakePayment, string> = { none: 'border border-ivory/20 text-ivory-200', awaiting: 'bg-amber-400/20 text-amber-300', paid: 'bg-emerald-400/20 text-emerald-300', refunded: 'border border-ivory/20 text-ivory-200' };
const payOf = (c: any): CakePayment => c.payment_status ?? 'none';
/** the day the cake is due: agreed with the customer, or wished for */
const dayOf = (c: any): string => c.confirmed_date ?? c.event_date;
const timeOf = (c: any): string => String((c.confirmed_at ? c.confirmed_time : c.event_time) ?? '').slice(0, 5);

/** the queues of the flow; a cancelled order whose money was not returned yet stays in sight */
const GROUPS: [string, string, (c: any) => boolean][] = [
  ['new', 'Təsdiq gözləyir', (c) => c.orders.status === 'new'],
  ['pay', 'Ödəniş gözləyir', (c) => c.orders.status === 'confirmed'],
  ['make', 'Hazırlanır', (c) => ['preparing', 'ready', 'on_the_way'].includes(c.orders.status)],
  ['refund', 'Qaytarılmalı', (c) => c.orders.status === 'cancelled' && payOf(c) === 'paid'],
  ['all', 'Hamısı', () => true],
];

export function Cakes({ sb, branches }: { sb: SB; branches: { id: string; name: string }[] }) {
  const [tab, setTab] = useState<'orders' | 'settings'>('orders');
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {([['orders', 'Sifarişlər'], ['settings', 'Tənzimləmələr']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('chip', tab === k && 'chip-active')}>{l}</button>)}
      </div>
      {tab === 'orders' ? <Requests sb={sb} branches={branches} /> : <Settings sb={sb} />}
    </div>
  );
}

function Requests({ sb, branches }: { sb: SB; branches: { id: string; name: string }[] }) {
  const [filter, setFilter] = useState('new');
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery<any[]>(async () => sb.from('cake_orders').select('*, orders(*)').order('event_date').limit(500), []);
  const pay = useQuery<any>(async () => sb.from('settings').select('value').eq('key', 'cake_payment').maybeSingle(), []);
  const rows = (q.data ?? []).filter((c) => c.orders);
  const list = rows.filter(GROUPS.find((g) => g[0] === filter)![2]).sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  const [err, setErr] = useState<string | null>(null);
  /** runs one change, then reads the list again: what is shown is always what the database has */
  const run = async (f: () => PromiseLike<{ error: any }>): Promise<boolean> => {
    setErr(null);
    const { error } = await f();
    if (error) setErr(flowError(error.message));
    await q.reload();
    return !error;
  };
  return (
    <Panel title="Sushi tort sifarişləri" actions={<button className="btn-ghost !px-4 !py-2 text-xs" onClick={() => q.reload()}>Yenilə</button>}>
      <div className="mb-5 flex flex-wrap gap-2">
        {GROUPS.map(([k, l, f]) => { const n = rows.filter(f).length; return k === 'refund' && !n && filter !== k ? null : <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)} className={cx('chip !py-1.5 text-xs', filter === k && 'chip-active')}>{l} ({n})</button>; })}
      </div>
      <ErrorNote error={q.error ?? err} />
      {q.loading && !q.data && <div className="shimmer h-40 rounded-2xl" />}
      {q.data && !list.length && <p className="py-10 text-center text-sm text-ivory-400">Bu mərhələdə sifariş yoxdur.</p>}
      <div className="space-y-2">
        {list.map((c) => {
          const o = c.orders, st = statusOf(o.status), day = dayOf(c), time = timeOf(c), late = day < bakuDay() && !['completed', 'cancelled'].includes(o.status);
          return (
            <div key={c.id} className="rounded-2xl border border-ivory/5 bg-ink-900/60">
              <button onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} className="grid w-full grid-cols-2 items-center gap-2 p-4 text-left text-sm lg:grid-cols-[80px_170px_1fr_110px_220px]">
                <span className="font-display text-lg text-sushi">№{o.order_number}</span>
                <span className={cx('font-semibold', late && 'text-red-300')}>{azDate(day)}{time && `, ${time}`}{late && <span className="block text-xs">tarix keçib</span>}</span>
                <span className="truncate">{o.customer_name}<span className="block text-xs text-ivory-400">{o.phone} · {c.pieces} ədəd</span></span>
                <span className="font-display">{money(Number(o.total))}</span>
                <span className="flex flex-wrap gap-1.5"><span className={cx('rounded-full px-3 py-1 text-xs', st[2])}>{st[1]}</span><span className={cx('rounded-full px-3 py-1 text-xs', PAY_CLS[payOf(c)])}>{PAYMENT_STATUS[payOf(c)].admin}</span>{c.needs_change && <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs text-amber-300">Dəyişiklik lazımdır</span>}</span>
              </button>
              {open === c.id && <Request key={`${c.id}${o.status}${payOf(c)}`} sb={sb} c={c} branches={branches} info={pay.data?.value?.info ?? ''} run={run} />}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

type Run = (f: () => PromiseLike<{ error: any }>) => Promise<boolean>;

function Request({ sb, c, branches, info, run }: { sb: SB; c: any; branches: { id: string; name: string }[]; info: string; run: Run }) {
  const o = c.orders;
  const short = (id: string) => branches.find((b) => b.id === id)?.name.replace('Sushi Banito – ', '') ?? id;
  const [note, setNote] = useState<string>(c.staff_note ?? '');
  // drawn from what was saved with the order, so later menu changes do not alter it
  const byId = useMemo(() => Object.fromEntries(c.items.map((i: any) => [i.product_id, { pieces: i.pieces / i.qty, visual: i.visual, category: i.category, name: i.name }])), [c.items]);
  const design = useMemo<CakeDesign>(() => ({ ref: c.config_ref, ...c.design, items: c.items.map((i: any) => ({ productId: i.product_id, qty: i.qty })), decorations: c.decorations.map((d: any) => d.id), occasion: c.occasion, date: c.event_date, time: c.event_time ?? '', inscription: c.inscription ?? '', notes: c.notes ?? '' }), [c]);
  const review = (patch: { needs_change?: boolean; staff_note?: string }) => run(() => sb.from('cake_orders').update(patch).eq('id', c.id));
  const message = `Salam, ${o.customer_name}! Sushi Banito-dan №${o.order_number} sushi tort sifarişinizlə bağlı yazırıq (${azDate(dayOf(c))}).${note.trim() ? ` ${note.trim()}` : ''}`;
  return (
    <div className="grid gap-5 border-t border-ivory/5 p-4 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        <CakePreview design={design} byId={byId} className="h-[340px] rounded-2xl" />
        <div className="flex items-center gap-4 rounded-2xl border border-ivory/10 p-3">
          <CakePlan design={design} byId={byId} className="h-28 w-28 shrink-0" />
          <div className="space-y-0.5 text-[13px]">
            <p className="font-semibold">{typeName(design)}</p>
            <p className="text-ivory-400">Düzülüş: {PATTERNS.find((p) => p.id === design.pattern)?.name}</p>
            <p className="text-ivory-400">Üslub: {THEMES[design.theme]?.name}</p>
            <p className="text-ivory-400">Altlıq: {BASES[design.base]?.name}, boşqab: {PLATE_NAME[design.plate]}</p>
          </div>
        </div>
        <div className="space-y-1">
          <p><span className="text-ivory-400">Münasibət:</span> {occasionName(c.occasion)}</p>
          <p><span className="text-ivory-400">Müştərinin istədiyi vaxt:</span> <b>{azDate(c.event_date)}{c.event_time && `, saat ${String(c.event_time).slice(0, 5)}`}</b></p>
          {c.inscription && <p><span className="text-ivory-400">Yazı:</span> “{c.inscription}”</p>}
          {c.notes && <p><span className="text-ivory-400">Müştərinin istəyi:</span> {c.notes}</p>}
          <p><span className="text-ivory-400">Ünvan:</span> {o.address}{o.apartment ? `, ${o.apartment}` : ''} · {o.zone_name}</p>
          <p><span className="text-ivory-400">Filial:</span> {short(o.branch_id)} · <span className="text-ivory-400">göndərilib</span> {fmtDate(o.created_at)}</p>
        </div>
        <ul className="space-y-1 border-t border-ivory/10 pt-3">
          {c.items.map((i: any) => <li key={i.product_id} className="flex justify-between gap-2"><span>{i.name} × {i.qty} <span className="text-ivory-400">({i.pieces} əd.)</span></span><span>{money(Number(i.line_total))}</span></li>)}
          <li className="flex justify-between gap-2 text-ivory-200"><span>Tortun hazırlanması</span><span>{money(Number(c.service_fee))}</span></li>
          {c.decorations.map((d: any) => <li key={d.id} className="flex justify-between gap-2 text-ivory-200"><span>Bəzək: {d.name}</span><span>{money(Number(d.price))}</span></li>)}
          <li className="flex justify-between gap-2 border-t border-ivory/10 pt-1 font-semibold"><span>Tort</span><span>{money(Number(c.total))}</span></li>
          {Number(c.price_adjustment ?? 0) !== 0 && <li className="flex justify-between gap-2 text-ivory-200"><span>Qiymət düzəlişi{c.price_note ? ` (${c.price_note})` : ''}</span><span>{money(Number(c.price_adjustment))}</span></li>}
          <li className="flex justify-between gap-2 text-ivory-400"><span>Bütün sifariş (endirim {money(Number(o.discount))}, çatdırılma {money(Number(o.delivery_fee))})</span><span>{money(Number(o.total))}</span></li>
        </ul>
      </div>
      <div className="space-y-4">
        <Flow sb={sb} c={c} branches={branches} short={short} info={info} run={run} />
        <div className="rounded-2xl border border-ivory/10 p-3">
          <label className="label" htmlFor={`note-${c.id}`}>Restoranın qeydi (müştəri bunu saytda görmür)</label>
          <textarea id={`note-${c.id}`} rows={2} maxLength={500} className="input resize-none !py-2 text-sm" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Məs.: bu düzülüş mümkün deyil, iki mərtəbəli təklif edirik" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className="btn-ghost !px-4 !py-2 text-xs" disabled={note === (c.staff_note ?? '')} onClick={() => review({ staff_note: note })}>Qeydi saxla</button>
            {o.status === 'new' && <button className={cx('rounded-full border px-4 py-2 text-xs', c.needs_change ? 'border-amber-300/60 bg-amber-400/20 text-amber-300' : 'border-ivory/20')} aria-pressed={c.needs_change} onClick={() => review({ needs_change: !c.needs_change })}>{c.needs_change ? '✓ Dəyişiklik istənilib' : 'Dəyişiklik istə'}</button>}
            <a className="btn-ghost !px-4 !py-2 text-xs" href={`tel:${o.phone}`}>Zəng et</a>
            <a className="btn-ghost !px-4 !py-2 text-xs" target="_blank" rel="noreferrer" href={`https://wa.me/${String(o.phone).replace(/\D/g, '')}?text=${encodeURIComponent(message)}`}>WhatsApp-da yaz</a>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The next step of the order. The database enforces the same order of steps, whatever is pressed here. */
function Flow({ sb, c, branches, short, info, run }: { sb: SB; c: any; branches: { id: string; name: string }[]; short: (id: string) => string; info: string; run: Run }) {
  const o = c.orders, pay = payOf(c);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const act = async (f: () => PromiseLike<{ error: any }>, question?: string) => {
    if (busy || (question && !confirm(question))) return;
    setBusy(true);
    const ok = await run(f);
    setBusy(false);
    if (ok) setEdit(false);
  };
  const status = (s: string, question?: string) => act(() => sb.from('orders').update({ status: s }).eq('id', o.id), question);
  const payment = (s: CakePayment, question: string) => act(() => sb.rpc('cake_payment', { p_order: o.id, p_status: s }), question);
  const cancel = !['completed', 'cancelled'].includes(o.status) && <button disabled={busy} className="min-h-[40px] rounded-full border border-red-300/40 px-4 text-xs text-red-300" onClick={() => status('cancelled', pay === 'paid' ? `№${o.order_number} ödənilib. Ləğv etsəniz, ${money(Number(o.total))} müştəriyə qaytarılmalıdır. Ləğv edilsin?` : `№${o.order_number} ləğv edilsin?`)}>Ləğv et</button>;
  const agreed = c.confirmed_at && (
    <p className="text-ivory-200">Razılaşdırılıb: <b>{azDate(c.confirmed_date)}{timeOf(c) && `, saat ${timeOf(c)}`}</b>, {short(o.branch_id)}, <b>{money(Number(o.total))}</b>.</p>
  );
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/track/?t=${o.track_token}`;
  const ask = `Salam, ${o.customer_name}! №${o.order_number} sushi tort sifarişiniz təsdiqləndi.\nTarix: ${azDate(dayOf(c))}${timeOf(c) ? `, saat ${timeOf(c)}` : ''}\nFilial: ${short(o.branch_id)}\nYekun məbləğ: ${Number(o.total).toFixed(2)} AZN\n\nÖdəniş məlumatı:\n${c.payment_info ?? ''}\n\nSifarişi izləyin: ${link}`;
  const NEXT: Record<string, [string, string]> = { preparing: ['ready', 'Tort hazırdır'], ready: ['on_the_way', 'Kuryerə verildi'], on_the_way: ['completed', 'Çatdırıldı'] };
  return (
    <div className="space-y-3 rounded-2xl border border-sushi/40 p-4">
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <p><span className="text-ivory-400">Sifariş:</span> <b>{statusOf(o.status)[1]}</b></p>
        <p><span className="text-ivory-400">Ödəniş:</span> <b>{PAYMENT_STATUS[pay].admin}</b>{c.paid_at && <span className="text-ivory-400"> · {fmtDate(c.paid_at)}</span>}</p>
      </div>
      {(o.status === 'new' || edit) && <Confirm sb={sb} c={c} branches={branches} info={c.payment_info ?? info} busy={busy} act={act} onClose={edit ? () => setEdit(false) : undefined} />}
      {o.status === 'confirmed' && !edit && (
        <>
          {agreed}
          {payInfoReady(c.payment_info) ? <p className="whitespace-pre-line break-words rounded-xl border border-ivory/10 p-3 text-ivory-200">{c.payment_info}</p> : <p role="alert" className="rounded-xl bg-shu/25 p-3">Bu sifarişdə tam ödəniş məlumatı yoxdur. Müştəriyə hələ heç nə ödəməmək yazılıb. “Razılaşmanı dəyiş” düyməsi ilə məlumatı yazın.</p>}
          {payInfoReady(c.payment_info) && <p className="text-xs text-ivory-400">Müştəri bunu izləmə səhifəsində görür. WhatsApp mesajı hazır yazılıb, göndərmək üçün siz basmalısınız.</p>}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="btn-primary !px-5 !py-2.5 text-sm" onClick={() => payment('paid', `№${o.order_number}: ${money(Number(o.total))} hesaba daxil olub? Sifariş hazırlanmaya keçəcək.`)}>Ödənişi təsdiqlə</button>
            {payInfoReady(c.payment_info) && <a className="btn-ghost !px-4 !py-2 text-xs" target="_blank" rel="noreferrer" href={`https://wa.me/${String(o.phone).replace(/\D/g, '')}?text=${encodeURIComponent(ask)}`}>Ödəniş məlumatını WhatsApp-da göndər</a>}
            <button disabled={busy} className="btn-ghost !px-4 !py-2 text-xs" onClick={() => setEdit(true)}>Razılaşmanı dəyiş</button>
          </div>
        </>
      )}
      {NEXT[o.status] && (
        <>
          {agreed}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="btn-primary !px-5 !py-2.5 text-sm" onClick={() => status(NEXT[o.status][0])}>{NEXT[o.status][1]}</button>
            {o.status === 'preparing' && !o.ops_claimed_at && !o.ops_imported_at && <button disabled={busy} className="btn-ghost !px-4 !py-2 text-xs" onClick={() => payment('awaiting', 'Ödəniş təsdiqi geri götürülsün? Sifariş yenidən ödəniş gözləyəcək.')}>Ödəniş təsdiqini geri götür</button>}
          </div>
        </>
      )}
      {o.status === 'completed' && agreed}
      {o.status === 'cancelled' && (pay === 'paid'
        ? <div className="space-y-2"><p className="font-semibold text-amber-300">Müştəriyə {money(Number(o.total))} qaytarılmalıdır.</p><button disabled={busy} className="btn-ghost !px-4 !py-2 text-xs" onClick={() => payment('refunded', `${money(Number(o.total))} müştəriyə qaytarılıb?`)}>Məbləğ qaytarıldı</button></div>
        : pay !== 'refunded' && <button disabled={busy} className="btn-ghost !px-4 !py-2 text-xs" onClick={() => status(c.confirmed_at ? 'confirmed' : 'new')}>Sifarişi bərpa et</button>)}
      {cancel}
    </div>
  );
}

function Confirm({ sb, c, branches, info, busy, act, onClose }: { sb: SB; c: any; branches: { id: string; name: string }[]; info: string; busy: boolean; act: (f: () => PromiseLike<{ error: any }>) => void; onClose?: () => void }) {
  const o = c.orders;
  const [f, setF] = useState({ branch: o.branch_id as string, date: dayOf(c), time: timeOf(c), total: Number(o.total).toFixed(2), info: null as string | null, note: (c.price_note ?? '') as string });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (p: Partial<typeof f>) => { setMsg(null); setF((x) => ({ ...x, ...p })); };
  // counted from the day the request was sent, and never in the past
  const min = [bakuDay(2, Date.parse(o.created_at)), bakuDay()].sort()[1];
  const total = Number(String(f.total).replace(',', '.'));
  // prefilled from the settings, which may arrive after this form
  const text = f.info ?? info;
  const base = Number(o.total) - Number(c.price_adjustment ?? 0), diff = Math.round((total - base) * 100) / 100;
  const id = (k: string) => `${k}-${c.id}`;
  const send = () => {
    const bad = !f.date || f.date < min ? `Tarix ən tezi ${azDate(min)} ola bilər.` : !(total > Number(o.delivery_fee)) ? flowError('cake_price') : !payInfoReady(text) ? flowError('cake_payment_info') : null;
    if (bad) return setMsg(bad);
    act(() => sb.rpc('cake_confirm', { p_order: o.id, p_branch: f.branch, p_date: f.date, p_time: f.time, p_total: total, p_info: text, p_note: f.note }));
  };
  return (
    <div className="space-y-3">
      <p className="text-ivory-200">{onClose ? 'Razılaşmanı dəyişin. Müştəri yeni məlumatı izləmə səhifəsində görəcək.' : 'Müştəri ilə əlaqə saxlayın, razılaşdığınızı yazın və təsdiqləyin. Bundan sonra müştəri ödəniş məlumatını görəcək.'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor={id('br')}>Filial</label><select id={id('br')} className="input !py-2 text-sm" value={f.branch} onChange={(e) => set({ branch: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name.replace('Sushi Banito – ', '')}</option>)}</select></div>
        <div><label className="label" htmlFor={id('tot')}>Yekun məbləğ, çatdırılma daxil (₼)</label><input id={id('tot')} inputMode="decimal" className="input !py-2 text-sm" value={f.total} onChange={(e) => set({ total: e.target.value })} /></div>
        <div><label className="label" htmlFor={id('day')}>Tarix</label><input id={id('day')} type="date" min={min} className="input !py-2 text-sm" value={f.date} onChange={(e) => set({ date: e.target.value })} /></div>
        <div><label className="label" htmlFor={id('tm')}>Saat</label><input id={id('tm')} type="time" className="input !py-2 text-sm" value={f.time} onChange={(e) => set({ time: e.target.value })} /></div>
      </div>
      {Number.isFinite(diff) && diff !== 0 && (
        <div><label className="label" htmlFor={id('why')}>Qiymət düzəlişi {diff > 0 ? '+' : '−'}{money(Math.abs(diff))}: səbəb (müştəri görür)</label><input id={id('why')} maxLength={200} className="input !py-2 text-sm" value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Məs.: əlavə bəzək" /></div>
      )}
      <div><label className="label" htmlFor={id('inf')}>Müştəri üçün ödəniş məlumatı</label><textarea id={id('inf')} rows={3} maxLength={600} className="input resize-none !py-2 text-sm" value={text} onChange={(e) => set({ info: e.target.value })} placeholder="Hara və necə ödəmək lazımdır" /></div>
      {!payInfoReady(info) && f.info === null && <p className="text-sm text-amber-300">Tənzimləmələrdə ödəniş məlumatı yoxdur. Burada yazmasanız, sifarişi təsdiqləmək olmur.</p>}
      {payInfoDoubt(text) && <p className="text-sm text-amber-300">{payInfoDoubt(text)}</p>}
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className="btn-primary !px-5 !py-2.5 text-sm" onClick={send}>{busy ? '…' : onClose ? 'Dəyişikliyi saxla' : 'Sifarişi təsdiqlə'}</button>
        {onClose && <button className="btn-ghost !px-4 !py-2 text-xs" onClick={onClose}>Bağla</button>}
      </div>
    </div>
  );
}

/** Account details customers see after their order is confirmed; kept apart from the public cake settings. */
function PaymentInfo({ sb }: { sb: SB }) {
  const q = useQuery<any>(async () => sb.from('settings').select('value').eq('key', 'cake_payment').maybeSingle(), []);
  const [draft, setDraft] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (!q.data) return q.loading ? null : <Panel title="Ödəniş məlumatı"><ErrorNote error={q.error} /><p className="text-sm">Ödəniş mərhələsi bazaya hələ quraşdırılmayıb (supabase/phase5/migration.sql).</p></Panel>;
  const shown: string = draft ?? q.data.value?.info ?? '';
  const save = async () => {
    const { error } = await sb.from('settings').update({ value: { info: draft!.trim() } }).eq('key', 'cake_payment');
    setMsg(error ? `Xəta: ${error.message}` : 'Yadda saxlanıldı.');
    if (!error) { await q.reload(); setDraft(null); }
  };
  return (
    <Panel title="Ödəniş məlumatı">
      <p className="mb-3 text-sm text-ivory-400">Müştəri bunu yalnız sifarişi təsdiqlənəndən sonra və ödəniş təsdiqlənənə qədər görür. Hər sifarişi təsdiqləyəndə dəyişmək olar.</p>
      <label className="label" htmlFor="ck-pay">Hara və necə ödəmək lazımdır</label>
      <textarea id="ck-pay" rows={3} maxLength={600} className="input resize-none text-sm" value={shown} onChange={(e) => { setMsg(null); setDraft(e.target.value); }} />
      {!payInfoReady(shown) && <p role="status" className="mt-2 text-sm text-amber-300">{shown.trim() ? 'Məlumat çox qısadır: hara və necə ödəmək lazım olduğunu tam yazın.' : 'Boşdur. Müştəri tort sorğusu göndərə bilir, amma sifarişi təsdiqləyəndə ödəniş məlumatını hər dəfə əl ilə yazmalısınız.'}</p>}
      {payInfoDoubt(shown) && <p className="mt-2 text-sm text-amber-300">{payInfoDoubt(shown)}</p>}
      <div className="mt-3 flex items-center gap-3"><button className="btn-primary !px-5 !py-2.5 text-sm" disabled={draft === null || (Boolean(draft.trim()) && !payInfoReady(draft))} onClick={save}>Ödəniş məlumatını saxla</button>{msg && <p role="status" className="text-sm">{msg}</p>}</div>
    </Panel>
  );
}

function Settings({ sb }: { sb: SB }) {
  const cfg = useQuery<any>(async () => sb.from('settings').select('value').eq('key', 'sushi_cake').maybeSingle(), []);
  const prods = useQuery<any[]>(async () => sb.from('products').select('id,name,category,pieces,price,active').eq('active', true).in('category', ['rolls', 'sets']).order('category').order('sort'), []);
  const [draft, setDraft] = useState<CakeConfig | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const c: CakeConfig | null = draft ?? (cfg.data?.value ? { ...cfg.data.value, fee: Number(cfg.data.value.fee ?? 20) } : null);
  if (cfg.error || prods.error) return <Panel><ErrorNote error={cfg.error ?? prods.error} /></Panel>;
  if (!c || !prods.data) return <Panel>{cfg.data === null && !cfg.loading ? <p className="text-sm">Sushi tort bazaya hələ quraşdırılmayıb (supabase/phase4/migration.sql).</p> : <div className="shimmer h-40 rounded-2xl" />}</Panel>;
  const set = (p: Partial<CakeConfig>) => { setMsg(null); setDraft({ ...c, ...p }); };
  const row = <K extends 'types' | 'plates' | 'bases' | 'decorations'>(k: K, id: string, p: object) => set({ [k]: (c[k] as any[]).map((x) => (x.id === id ? { ...x, ...p } : x)) } as Partial<CakeConfig>);
  /** why a product cannot be used at all, whatever the owner chooses */
  const reason = (p: any) => (p.pieces === 1 ? '1 ədəddir, torta düzülmür' : p.pieces < 2 ? 'ədəd sayı yazılmayıb' : p.category === 'sets' && p.pieces < c.min_set_pieces ? `${p.pieces} ədəd, ${c.min_set_pieces}-dan az` : null);
  const usable = c.products.filter((id) => { const p = prods.data!.find((x) => x.id === id); return p && !reason(p); });
  const range = (id: string) => GEOMETRY_RANGE[(id === 'custom' ? 'heart' : id) as keyof typeof GEOMETRY_RANGE];
  const save = async () => {
    const bad = !Number.isInteger(c.lead_days) || c.lead_days < 2 || c.lead_days > 30 ? 'Hazırlıq müddəti 2–30 gün olmalıdır'
      : !(c.fee >= 0 && c.fee <= 1000) || Math.round(c.fee * 100) / 100 !== c.fee ? 'Hazırlanma haqqını yoxlayın (0–1000 ₼)'
      : !Number.isInteger(c.min_rolls) || c.min_rolls < 1 || c.min_rolls > 30 ? 'Minimum roll sayı 1–30 olmalıdır'
      : !Number.isInteger(c.min_set_pieces) || c.min_set_pieces < 2 || c.min_set_pieces > 300 ? 'Setin minimum ədəd sayını yoxlayın'
      : !Number.isInteger(c.max_days) || c.max_days < c.lead_days || c.max_days > 365 ? 'Ən uzaq tarix düzgün deyil'
      : c.types.some((t) => t.on && (!(t.min >= range(t.id).min) || !(t.max <= range(t.id).max) || t.min > t.max)) ? 'Tort növlərinin ədəd həddini yoxlayın'
      : c.decorations.some((d) => !d.name.trim() || !(Number.isFinite(d.price) && d.price >= 0 && d.price <= 1000)) ? 'Hər bəzəyin adını və qiymətini yazın (pulsuzdursa, 0)'
      : c.inscription.on && !(c.inscription.max >= 1 && c.inscription.max <= 60) ? 'Yazının uzunluğu 1–60 simvol olmalıdır'
      : c.enabled && (!usable.length || !c.types.some((t) => t.on) || !c.plates.some((t) => t.on) || !c.bases.some((t) => t.on)) ? 'Açmaq üçün ən azı bir məhsul, bir tort növü, bir boşqab və bir altlıq seçin' : null;
    if (bad) return setMsg(bad);
    setBusy(true);
    const { error } = await sb.from('settings').update({ value: { ...c, products: c.products.filter((id) => prods.data!.some((p) => p.id === id)) } }).eq('key', 'sushi_cake');
    setBusy(false);
    if (error) return setMsg(`Xəta: ${error.message}`);
    setDraft(null);
    cfg.reload();
    setMsg('Yadda saxlanıldı. Saytda təxminən bir dəqiqəyə görünəcək.');
  };
  const num = 'input !w-24 !py-2 text-sm';
  const box = 'h-5 w-5 shrink-0 accent-[#F67626]';
  return (
    <div className="space-y-4">
      <Panel title="Sushi tort sifarişi">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className={cx(box, 'mt-0.5')} checked={c.enabled} onChange={(e) => set({ enabled: e.target.checked })} /><span><b>Müştərilər sushi tort sifariş edə bilsin</b><span className="mt-0.5 block text-ivory-400">Söndürülübsə, saytda sushi tort təklifi görünmür.</span></span></label>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div><label className="label" htmlFor="ck-lead">Hazırlıq üçün ən azı (gün)</label><input id="ck-lead" type="number" min={2} max={30} className={num} value={Number.isNaN(c.lead_days) ? '' : c.lead_days} onChange={(e) => set({ lead_days: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="ck-max">Ən çoxu neçə gün sonraya</label><input id="ck-max" type="number" min={1} max={365} className={num} value={Number.isNaN(c.max_days) ? '' : c.max_days} onChange={(e) => set({ max_days: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="ck-fee">Hazırlanma haqqı (₼)</label><input id="ck-fee" type="number" min={0} max={1000} step="0.5" className={num} value={Number.isNaN(c.fee) ? '' : c.fee} onChange={(e) => set({ fee: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="ck-rolls">Ən azı neçə roll</label><input id="ck-rolls" type="number" min={1} max={30} className={num} value={Number.isNaN(c.min_rolls) ? '' : c.min_rolls} onChange={(e) => set({ min_rolls: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="ck-set">Və ya ən azı neçə ədədlik set</label><input id="ck-set" type="number" min={2} max={300} className={num} value={Number.isNaN(c.min_set_pieces) ? '' : c.min_set_pieces} onChange={(e) => set({ min_set_pieces: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
        </div>
        <p className="mt-4 text-xs text-ivory-400">Ödəniş tam məbləğlədir. Dəyişikliklər yeni sorğulara aiddir, göndərilmiş sifarişlərin qiyməti dəyişmir. Rollarla yanaşı tort növünün ədəd həddi də ödənməlidir.</p>
      </Panel>
      <PaymentInfo sb={sb} />
      <Panel title={`Tort üçün uyğun məhsullar (${usable.length})`}>
        <p className="mb-4 text-sm text-ivory-400">Yalnız burada seçdikləriniz tort üçün təklif olunur. Sous, içki və qəlyanaltı buraya düşmür.</p>
        {(['rolls', 'sets'] as const).map((k) => (
          <div key={k} className="mb-5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="label !mb-0 mr-2">{k === 'rolls' ? 'Rollar' : 'Setlər'}</p>
              {([['Hamısını seç', true], ['Hamısını çıxar', false]] as const).map(([l, on]) => <button key={l} type="button" aria-label={`${k === 'rolls' ? 'Rollar' : 'Setlər'}: ${l.toLowerCase()}`} className="min-h-[36px] rounded-full border border-ivory/20 px-3 text-xs" onClick={() => { const ids = prods.data!.filter((p) => p.category === k && !reason(p)).map((p) => p.id); set({ products: [...c.products.filter((x) => !ids.includes(x)), ...(on ? ids : [])] }); }}>{l}</button>)}
            </div>
            <div className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
              {prods.data!.filter((p) => p.category === k).map((p) => {
                const why = reason(p);
                return <label key={p.id} className={cx('flex min-h-[40px] items-center gap-2.5 text-sm', why && 'opacity-50')}><input type="checkbox" className={box} disabled={Boolean(why)} checked={!why && c.products.includes(p.id)} onChange={(e) => set({ products: e.target.checked ? [...c.products, p.id] : c.products.filter((x) => x !== p.id) })} /><span>{p.name} <span className="text-xs text-ivory-400">{why ?? `${p.pieces} əd.`}</span></span></label>;
              })}
            </div>
          </div>
        ))}
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Tort növləri">
          <div className="space-y-3">
            {c.types.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex w-36 items-center gap-2.5"><input type="checkbox" className={box} checked={t.on} onChange={(e) => row('types', t.id, { on: e.target.checked })} />{TYPE_INFO[t.id].name}</label>
                <input type="number" aria-label={`${TYPE_INFO[t.id].name}: ən azı`} className={num} value={Number.isNaN(t.min) ? '' : t.min} onChange={(e) => row('types', t.id, { min: e.target.value === '' ? NaN : Number(e.target.value) })} />–
                <input type="number" aria-label={`${TYPE_INFO[t.id].name}: ən çoxu`} className={num} value={Number.isNaN(t.max) ? '' : t.max} onChange={(e) => row('types', t.id, { max: e.target.value === '' ? NaN : Number(e.target.value) })} /> ədəd
                <span className="text-xs text-ivory-400">mümkün: {range(t.id).min}–{range(t.id).max}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Bəzəklər">
          <p className="mb-4 text-sm text-ivory-400">Yalnız həqiqətən hazırlaya bildiyiniz bəzəkləri açın.</p>
          <div className="space-y-3">
            {c.decorations.map((d) => (
              <div key={d.id} className="flex items-center gap-3 text-sm">
                <input type="checkbox" className={box} aria-label={`${d.name}: təklif et`} checked={d.on} onChange={(e) => row('decorations', d.id, { on: e.target.checked })} />
                <input className="input min-w-0 !py-2 text-sm" aria-label="Bəzəyin adı" value={d.name} maxLength={40} onChange={(e) => row('decorations', d.id, { name: e.target.value })} />
                <input type="number" min={0} step="0.5" className={num} aria-label={`${d.name}: qiymət`} value={Number.isNaN(d.price) ? '' : d.price} onChange={(e) => row('decorations', d.id, { price: e.target.value === '' ? NaN : Number(e.target.value) })} />₼
                <button type="button" aria-label={`${d.name || 'Bəzək'}: sil`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-red-300/40 text-red-300" onClick={() => set({ decorations: c.decorations.filter((x) => x.id !== d.id) })}>✕</button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost !px-4 !py-2 text-xs" disabled={c.decorations.length >= 20} onClick={() => set({ decorations: [...c.decorations, { id: `x${Date.now().toString(36)}`, name: '', price: NaN, on: true }] })}>+ Yeni bəzək</button>
              {Object.entries(DRAWN).filter(([id]) => !c.decorations.some((d) => d.id === id)).map(([id, name]) => <button key={id} type="button" className="btn-ghost !px-4 !py-2 text-xs" onClick={() => set({ decorations: [...c.decorations, { id, name, price: NaN, on: true }] })}>+ {name}</button>)}
            </div>
            <p className="text-xs text-ivory-400">3D görünüşdə yalnız topper, şamlar, yazı lövhəsi və bayram bəzəkləri çəkilir. Yeni əlavə etdikləriniz siyahıda və qiymətdə görünür. ✕ yalnız “Yadda saxla”dan sonra tətbiq olunur.</p>
            <div className="flex flex-wrap items-center gap-3 border-t border-ivory/10 pt-3 text-sm">
              <label className="flex items-center gap-2.5"><input type="checkbox" className={box} checked={c.inscription.on} onChange={(e) => set({ inscription: { ...c.inscription, on: e.target.checked } })} />Müştəri yazı istəyə bilsin, ən çoxu</label>
              <input type="number" aria-label="Yazının uzunluğu" className={num} value={Number.isNaN(c.inscription.max) ? '' : c.inscription.max} onChange={(e) => set({ inscription: { ...c.inscription, max: e.target.value === '' ? NaN : Number(e.target.value) } })} /> simvol
            </div>
          </div>
        </Panel>
        <Panel title="Boşqablar"><div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">{c.plates.map((x) => <label key={x.id} className="flex items-center gap-2.5"><input type="checkbox" className={box} checked={x.on} onChange={(e) => row('plates', x.id, { on: e.target.checked })} />{PLATE_NAME[x.id]}</label>)}</div></Panel>
        <Panel title="Altlıq rəngləri"><div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">{c.bases.map((x) => <label key={x.id} className="flex items-center gap-2.5"><input type="checkbox" className={box} checked={x.on} onChange={(e) => row('bases', x.id, { on: e.target.checked })} /><span className="h-4 w-4 rounded-full border border-ivory/30" style={{ background: BASES[x.id].color }} />{BASES[x.id].name}</label>)}</div></Panel>
      </div>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-ivory/10 bg-ink-900 p-4">
        <button className="btn-primary" disabled={!draft || busy} onClick={save}>{busy ? '…' : 'Yadda saxla'}</button>
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </div>
    </div>
  );
}
