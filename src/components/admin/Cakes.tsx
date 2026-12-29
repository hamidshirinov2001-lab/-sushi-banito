'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { cx, fmtDate, money } from '@/lib/format';
import { azDate, bakuDay, BASES, GEOMETRY_RANGE, occasionName, PATTERNS, PLATE_NAME, THEMES, TYPE_INFO, typeName, type CakeConfig, type CakeDesign } from '@/lib/cake';
import { CakePlan } from '@/components/cake/CakePlan';
import { CakePreview } from '@/components/cake/CakePreview';
import { ErrorNote, Panel, useQuery, type SB } from './shared';

/** The order's own status (orders.status) is used, so the operator's program, tracking and this list always agree. */
const STATUS: [string, string, string][] = [
  ['new', 'Yeni sorğu', 'bg-sushi text-ink'],
  ['confirmed', 'Təsdiqləndi', 'bg-sky-400/20 text-sky-300'],
  ['preparing', 'Hazırlanır', 'bg-amber-400/20 text-amber-300'],
  ['ready', 'Hazırdır', 'bg-teal-400/20 text-teal-300'],
  ['completed', 'Çatdırıldı', 'bg-emerald-400/20 text-emerald-300'],
  ['cancelled', 'Ləğv edildi', 'bg-shu/25 text-red-300'],
];
const statusOf = (s: string) => STATUS.find((x) => x[0] === s) ?? (s === 'on_the_way' ? ['on_the_way', 'Yoldadır', 'bg-violet-400/20 text-violet-300'] : STATUS[0]);

export function Cakes({ sb, branches }: { sb: SB; branches: { id: string; name: string }[] }) {
  const [tab, setTab] = useState<'orders' | 'settings'>('orders');
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {([['orders', 'Sorğular'], ['settings', 'Tənzimləmələr']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('chip', tab === k && 'chip-active')}>{l}</button>)}
      </div>
      {tab === 'orders' ? <Requests sb={sb} branches={branches} /> : <Settings sb={sb} />}
    </div>
  );
}

function Requests({ sb, branches }: { sb: SB; branches: { id: string; name: string }[] }) {
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery<any[]>(async () => sb.from('cake_orders').select('*, orders(*)').order('event_date').limit(300), []);
  const list = (q.data ?? []).filter((c) => c.orders && (filter === 'all' || !['completed', 'cancelled'].includes(c.orders.status)));
  const [err, setErr] = useState<string | null>(null);
  const setStatus = async (c: any, status: string) => {
    if (status === 'cancelled' && !confirm(`№${c.orders.order_number} ləğv edilsin?`)) return;
    const { error } = await sb.from('orders').update({ status }).eq('id', c.order_id);
    setErr(error?.message ?? null);
    if (!error) q.setData((d) => d?.map((x) => (x.id === c.id ? { ...x, orders: { ...x.orders, status } } : x)) ?? d);
  };
  const review = async (c: any, patch: { needs_change?: boolean; staff_note?: string }) => {
    const { error } = await sb.from('cake_orders').update(patch).eq('id', c.id);
    setErr(error?.message ?? null);
    if (!error) q.setData((d) => d?.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) ?? d);
  };
  return (
    <Panel title="Sushi tort sorğuları" actions={<>
      {([['open', 'Açıq'], ['all', 'Hamısı']] as const).map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={cx('chip !py-1.5 text-xs', filter === k && 'chip-active')}>{l}</button>)}
      <button className="btn-ghost !px-4 !py-2 text-xs" onClick={() => q.reload()}>Yenilə</button>
    </>}>
      <ErrorNote error={q.error ?? err} />
      {q.loading && !q.data && <div className="shimmer h-40 rounded-2xl" />}
      {q.data && !list.length && <p className="py-10 text-center text-sm text-ivory-400">Sorğu yoxdur. Siyahı tədbir tarixinə görə düzülür.</p>}
      <div className="space-y-2">
        {list.map((c) => {
          const o = c.orders, st = statusOf(o.status), late = c.event_date < bakuDay() && !['completed', 'cancelled'].includes(o.status);
          return (
            <div key={c.id} className="rounded-2xl border border-ivory/5 bg-ink-900/60">
              <button onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} className="grid w-full grid-cols-2 items-center gap-2 p-4 text-left text-sm md:grid-cols-[80px_170px_1fr_110px_150px]">
                <span className="font-display text-lg text-sushi">№{o.order_number}</span>
                <span className={cx('font-semibold', late && 'text-red-300')}>{azDate(c.event_date)}{c.event_time && `, ${String(c.event_time).slice(0, 5)}`}{late && <span className="block text-xs">tarix keçib</span>}</span>
                <span className="truncate">{o.customer_name}<span className="block text-xs text-ivory-400">{o.phone} · {c.pieces} ədəd</span></span>
                <span className="font-display">{money(Number(o.total))}</span>
                <span className="flex flex-wrap gap-1.5"><span className={cx('rounded-full px-3 py-1 text-xs', st[2])}>{st[1]}</span>{c.needs_change && <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs text-amber-300">Dəyişiklik lazımdır</span>}</span>
              </button>
              {open === c.id && <Request c={c} branch={branches.find((b) => b.id === o.branch_id)?.name.replace('Sushi Banito – ', '') ?? o.branch_id} setStatus={(s) => setStatus(c, s)} review={(p) => review(c, p)} />}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function Request({ c, branch, setStatus, review }: { c: any; branch: string; setStatus: (s: string) => void; review: (p: { needs_change?: boolean; staff_note?: string }) => void }) {
  const o = c.orders;
  const [note, setNote] = useState<string>(c.staff_note ?? '');
  // drawn from what was saved with the order, so later menu changes do not alter it
  const byId = useMemo(() => Object.fromEntries(c.items.map((i: any) => [i.product_id, { pieces: i.pieces / i.qty, visual: i.visual, category: i.category, name: i.name }])), [c.items]);
  const design = useMemo<CakeDesign>(() => ({ ref: c.config_ref, ...c.design, items: c.items.map((i: any) => ({ productId: i.product_id, qty: i.qty })), decorations: c.decorations.map((d: any) => d.id), occasion: c.occasion, date: c.event_date, time: c.event_time ?? '', inscription: c.inscription ?? '', notes: c.notes ?? '' }), [c]);
  const message = `Salam, ${o.customer_name}! Sushi Banito-dan №${o.order_number} sushi tort sifarişinizlə bağlı yazırıq (${azDate(c.event_date)}).${note.trim() ? ` ${note.trim()}` : ''}`;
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
      </div>
      <div className="space-y-4">
        <div className="space-y-1">
          <p><span className="text-ivory-400">Münasibət:</span> {occasionName(c.occasion)}</p>
          <p><span className="text-ivory-400">İstənilən vaxt:</span> <b>{azDate(c.event_date)}{c.event_time && `, saat ${String(c.event_time).slice(0, 5)}`}</b></p>
          {c.inscription && <p><span className="text-ivory-400">Yazı:</span> “{c.inscription}”</p>}
          {c.notes && <p><span className="text-ivory-400">Müştərinin istəyi:</span> {c.notes}</p>}
          <p><span className="text-ivory-400">Ünvan:</span> {o.address}{o.apartment ? `, ${o.apartment}` : ''} · {o.zone_name}</p>
          <p><span className="text-ivory-400">Filial:</span> {branch} · <span className="text-ivory-400">göndərilib</span> {fmtDate(o.created_at)}</p>
        </div>
        <ul className="space-y-1 border-t border-ivory/10 pt-3">
          {c.items.map((i: any) => <li key={i.product_id} className="flex justify-between gap-2"><span>{i.name} × {i.qty} <span className="text-ivory-400">({i.pieces} əd.)</span></span><span>{money(Number(i.line_total))}</span></li>)}
          <li className="flex justify-between gap-2 text-ivory-200"><span>Tortun hazırlanması</span><span>{money(Number(c.service_fee))}</span></li>
          {c.decorations.map((d: any) => <li key={d.id} className="flex justify-between gap-2 text-ivory-200"><span>Bəzək: {d.name}</span><span>{money(Number(d.price))}</span></li>)}
          <li className="flex justify-between gap-2 border-t border-ivory/10 pt-1 font-semibold"><span>Tort</span><span>{money(Number(c.total))}</span></li>
          <li className="flex justify-between gap-2 text-ivory-400"><span>Bütün sifariş (endirim {money(Number(o.discount))}, çatdırılma {money(Number(o.delivery_fee))})</span><span>{money(Number(o.total))}</span></li>
        </ul>
        <div className="rounded-2xl border border-ivory/10 p-3">
          <label className="label" htmlFor={`note-${c.id}`}>Restoranın qeydi (müştəri bunu saytda görmür)</label>
          <textarea id={`note-${c.id}`} rows={2} maxLength={500} className="input resize-none !py-2 text-sm" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Məs.: bu düzülüş mümkün deyil, iki mərtəbəli təklif edirik" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className="btn-ghost !px-4 !py-2 text-xs" disabled={note === (c.staff_note ?? '')} onClick={() => review({ staff_note: note })}>Qeydi saxla</button>
            <button className={cx('rounded-full border px-4 py-2 text-xs', c.needs_change ? 'border-amber-300/60 bg-amber-400/20 text-amber-300' : 'border-ivory/20')} aria-pressed={c.needs_change} onClick={() => review({ needs_change: !c.needs_change })}>{c.needs_change ? '✓ Dəyişiklik istənilib' : 'Dəyişiklik istə'}</button>
            <a className="btn-ghost !px-4 !py-2 text-xs" href={`tel:${o.phone}`}>Zəng et</a>
            <a className="btn-ghost !px-4 !py-2 text-xs" target="_blank" rel="noreferrer" href={`https://wa.me/${String(o.phone).replace(/\D/g, '')}?text=${encodeURIComponent(message)}`}>WhatsApp-da yaz</a>
          </div>
        </div>
        <div>
          <p className="label">Status</p>
          <div className="flex flex-wrap gap-1.5">{STATUS.map(([k, l, cls]) => <button key={k} aria-pressed={o.status === k} onClick={() => setStatus(k)} className={cx('min-h-[36px] rounded-full px-3 text-xs transition', o.status === k ? cls : 'border border-ivory/10 text-ivory-400 hover:border-ivory/40')}>{l}</button>)}</div>
          {o.status === 'new' && <p className="mt-2 text-xs text-ivory-400">Tarix özü təsdiqlənmir: müştəri ilə razılaşandan sonra “Təsdiqləndi” seçin.</p>}
        </div>
      </div>
    </div>
  );
}

function Settings({ sb }: { sb: SB }) {
  const cfg = useQuery<any>(async () => sb.from('settings').select('value').eq('key', 'sushi_cake').maybeSingle(), []);
  const prods = useQuery<any[]>(async () => sb.from('products').select('id,name,category,pieces,price,active').eq('active', true).in('category', ['rolls', 'sets']).order('category').order('sort'), []);
  const [draft, setDraft] = useState<CakeConfig | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const c: CakeConfig | null = draft ?? cfg.data?.value ?? null;
  if (cfg.error || prods.error) return <Panel><ErrorNote error={cfg.error ?? prods.error} /></Panel>;
  if (!c || !prods.data) return <Panel>{cfg.data === null && !cfg.loading ? <p className="text-sm">Sushi tort bazaya hələ quraşdırılmayıb (supabase/phase4/migration.sql).</p> : <div className="shimmer h-40 rounded-2xl" />}</Panel>;
  const set = (p: Partial<CakeConfig>) => { setMsg(null); setDraft({ ...c, ...p }); };
  const row = <K extends 'types' | 'plates' | 'bases' | 'decorations'>(k: K, id: string, p: object) => set({ [k]: (c[k] as any[]).map((x) => (x.id === id ? { ...x, ...p } : x)) } as Partial<CakeConfig>);
  /** why a product cannot be used at all, whatever the owner chooses */
  const reason = (p: any) => (p.pieces < 2 ? 'ədəd sayı yazılmayıb' : p.category === 'sets' && p.pieces < c.min_set_pieces ? `${p.pieces} ədəd, ${c.min_set_pieces}-dan az` : null);
  const usable = c.products.filter((id) => { const p = prods.data!.find((x) => x.id === id); return p && !reason(p); });
  const range = (id: string) => GEOMETRY_RANGE[(id === 'custom' ? 'heart' : id) as keyof typeof GEOMETRY_RANGE];
  const save = async () => {
    const bad = !Number.isInteger(c.lead_days) || c.lead_days < 0 || c.lead_days > 30 ? 'Hazırlıq müddəti 0–30 gün olmalıdır'
      : !Number.isInteger(c.max_days) || c.max_days < c.lead_days || c.max_days > 365 ? 'Ən uzaq tarix düzgün deyil'
      : c.types.some((t) => t.on && (!(t.min >= range(t.id).min) || !(t.max <= range(t.id).max) || t.min > t.max)) ? 'Tort növlərinin ədəd həddini yoxlayın'
      : c.decorations.some((d) => d.on && (!d.name.trim() || !(Number(d.price) >= 0))) ? 'Bəzəyin adını və qiymətini yazın'
      : c.inscription.on && !(c.inscription.max >= 1 && c.inscription.max <= 60) ? 'Yazının uzunluğu 1–60 simvol olmalıdır'
      : c.enabled && (!usable.length || !c.types.some((t) => t.on) || !c.plates.some((t) => t.on) || !c.bases.some((t) => t.on)) ? 'Açmaq üçün ən azı bir məhsul, bir tort növü, bir boşqab və bir altlıq seçin' : null;
    if (bad) return setMsg(bad);
    setBusy(true);
    const { error } = await sb.from('settings').update({ value: { ...c, products: c.products.filter((id) => prods.data!.some((p) => p.id === id)), fee: undefined } }).eq('key', 'sushi_cake');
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
          <div><label className="label" htmlFor="ck-lead">Hazırlıq üçün ən azı (gün)</label><input id="ck-lead" type="number" min={0} max={30} className={num} value={Number.isNaN(c.lead_days) ? '' : c.lead_days} onChange={(e) => set({ lead_days: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
          <div><label className="label" htmlFor="ck-max">Ən çoxu neçə gün sonraya</label><input id="ck-max" type="number" min={1} max={365} className={num} value={Number.isNaN(c.max_days) ? '' : c.max_days} onChange={(e) => set({ max_days: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
          <div className="text-sm"><p className="label">Sabit qaydalar</p><p className="text-ivory-200">Hazırlanma haqqı 20.00 ₼. Minimum {c.min_rolls} roll və ya {c.min_set_pieces}+ ədədlik set.</p></div>
        </div>
      </Panel>
      <Panel title={`Tort üçün uyğun məhsullar (${usable.length})`}>
        <p className="mb-4 text-sm text-ivory-400">Yalnız burada seçdikləriniz tort üçün təklif olunur. Sous, içki və qəlyanaltı buraya düşmür.</p>
        {(['rolls', 'sets'] as const).map((k) => (
          <div key={k} className="mb-5">
            <p className="label">{k === 'rolls' ? 'Rollar' : 'Setlər'}</p>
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
              </div>
            ))}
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
