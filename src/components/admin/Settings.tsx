'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import type { Branch, DeliveryZone, PromoCode } from '@/lib/types';
import { zoneFromRow, zoneToRow, branchFromRow, branchToRow, promoFromRow, promoToRow, productToRow } from '@/lib/mappers';
import { defaultZones, defaultBranches, defaultPromos } from '@/data/delivery';
import { defaultProducts } from '@/data/products';
import { money, cx } from '@/lib/format';
import { Panel, ErrorNote, useQuery, type SB } from './shared';

const slug = (s: string) => s.toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export function Delivery({ sb }: { sb: SB }) {
  const q = useQuery<any[]>(async () => sb.from('delivery_zones').select('*').order('sort'), []);
  const [rows, setRows] = useState<Record<string, DeliveryZone>>({});
  const [name, setName] = useState('');
  const [fee, setFee] = useState(0);
  const zones = (q.data ?? []).map(zoneFromRow).map((z) => rows[z.id] ?? z);

  const save = async (z: DeliveryZone) => {
    const { error } = await sb.from('delivery_zones').upsert(zoneToRow(z));
    if (error) return alert(error.message);
    setRows((r) => { const n = { ...r }; delete n[z.id]; return n; });
    q.reload();
  };
  const add = async () => {
    if (!name.trim()) return;
    await save({ id: slug(name), name: name.trim(), fee, active: true, sort: zones.length });
    setName('');
    setFee(0);
  };
  const del = async (z: DeliveryZone) => {
    if (!confirm(`"${z.name}" ərazisi silinsin? (Deaktiv etmək daha təhlükəsizdir.)`)) return;
    const { error } = await sb.from('delivery_zones').delete().eq('id', z.id);
    if (error) alert(error.message.includes('foreign key') ? 'Bu ərazidə sifarişlər var — silmək əvəzinə deaktiv edin.' : error.message);
    else q.reload();
  };

  return (
    <Panel title="Çatdırılma əraziləri">
      <ErrorNote error={q.error} />
      <div className="mb-5 flex flex-wrap gap-2">
        <input className="input !w-56 !py-2 text-sm" placeholder="Yeni ərazi" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" min={0} step="0.5" className="input !w-28 !py-2 text-sm" value={fee} onChange={(e) => setFee(Number(e.target.value))} aria-label="Qiymət" />
        <button className="btn-primary !px-4 !py-2 text-xs" onClick={add}>+ Əlavə et</button>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {zones.map((z) => {
          const dirty = Boolean(rows[z.id]);
          const ch = (p: Partial<DeliveryZone>) => setRows((r) => ({ ...r, [z.id]: { ...z, ...p } }));
          return (
            <div key={z.id} className={cx('flex items-center gap-2 rounded-xl bg-ink-900/60 p-2.5 text-sm', !z.active && 'opacity-50')}>
              <input className="input !py-1.5 text-sm" value={z.name} onChange={(e) => ch({ name: e.target.value })} />
              <input type="number" min={0} step="0.5" className="input !w-20 !py-1.5 text-sm" value={z.fee} onChange={(e) => ch({ fee: Number(e.target.value) })} />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={z.active} onChange={(e) => save({ ...z, active: e.target.checked })} className="accent-[#F67626]" />Aktiv</label>
              {dirty && <button className="text-xs text-sushi" onClick={() => save(z)}>Saxla</button>}
              <button className="text-xs text-ivory-400 hover:text-shu" onClick={() => del(z)}>✕</button>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function Branches({ sb }: { sb: SB }) {
  const q = useQuery<any[]>(async () => sb.from('branches').select('*').order('name'), []);
  const [edit, setEdit] = useState<Record<string, Branch>>({});
  const list = (q.data ?? []).map(branchFromRow).map((b) => edit[b.id] ?? b);
  const save = async (b: Branch) => {
    if (!b.openTime !== !b.closeTime) return alert('Açılış və bağlanış saatının hər ikisini yazın və ya hər ikisini boş saxlayın');
    const { error } = await sb.from('branches').upsert(branchToRow(b));
    if (error) return alert(error.message);
    setEdit((e) => { const n = { ...e }; delete n[b.id]; return n; });
    q.reload();
  };
  const fields: [keyof Branch, string][] = [['name', 'Ad'], ['address', 'Ünvan'], ['phone', 'Telefon'], ['whatsapp', 'WhatsApp (yalnız rəqəm, 994…)'], ['hours', 'İş saatları'], ['coverage', 'Çatdırılma əhatəsi']];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ErrorNote error={q.error} />
      {list.map((b) => (
        <Panel key={b.id} title={b.name}>
          <div className="space-y-3">
            {fields.map(([k, l]) => (
              <div key={k}><label className="label">{l}</label><input className="input !py-2.5" value={String(b[k] ?? '')} onChange={(e) => setEdit((x) => ({ ...x, [b.id]: { ...b, [k]: e.target.value } }))} /></div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              {([['openTime', 'Açılış (Bakı vaxtı)'], ['closeTime', 'Bağlanış (Bakı vaxtı)']] as const).map(([k, l]) => (
                <div key={k}><label className="label">{l}</label><input type="time" className="input !py-2.5" value={(b[k] ?? '').slice(0, 5)} onChange={(e) => setEdit((x) => ({ ...x, [b.id]: { ...b, [k]: e.target.value } }))} /></div>
              ))}
            </div>
            <p className="text-xs text-ivory-400">Boş qalsa, filial sifarişi hər saat qəbul edir. Dolu olsa, bu saatlardan kənarda sifariş qəbul olunmur.</p>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.available} onChange={(e) => setEdit((x) => ({ ...x, [b.id]: { ...b, available: e.target.checked } }))} className="accent-[#F67626]" />Sifariş qəbul edir</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.isPlaceholder} onChange={(e) => setEdit((x) => ({ ...x, [b.id]: { ...b, isPlaceholder: e.target.checked } }))} className="accent-[#F67626]" />Məlumat təsdiqlənməyib</label>
            </div>
            <button className="btn-primary" disabled={!edit[b.id]} onClick={() => save(b)}>Yadda saxla</button>
          </div>
        </Panel>
      ))}
    </div>
  );
}

export function Promos({ sb }: { sb: SB }) {
  const q = useQuery<any[]>(async () => sb.from('promo_codes').select('*').order('created_at', { ascending: false }), []);
  const [p, setP] = useState<PromoCode>({ code: '', type: 'percent', value: 10, minOrder: 0, active: true, expiresAt: null });
  const save = async (x: PromoCode) => {
    if (!x.code.trim() || x.value <= 0) return alert('Kod və dəyər vacibdir');
    const { error } = await sb.from('promo_codes').upsert(promoToRow(x));
    if (error) return alert(error.message);
    q.reload();
  };
  const del = async (code: string) => {
    if (!confirm(`${code} silinsin?`)) return;
    await sb.from('promo_codes').delete().eq('code', code);
    q.reload();
  };
  return (
    <Panel title="Promo kodlar">
      <ErrorNote error={q.error} />
      <div className="mb-6 grid gap-2 md:grid-cols-6">
        <input className="input !py-2 uppercase md:col-span-2" placeholder="KOD" value={p.code} onChange={(e) => setP({ ...p, code: e.target.value.toUpperCase() })} />
        <select className="input !py-2" value={p.type} onChange={(e) => setP({ ...p, type: e.target.value as PromoCode['type'] })}><option value="percent">%</option><option value="fixed">AZN</option></select>
        <input type="number" className="input !py-2" value={p.value} onChange={(e) => setP({ ...p, value: Number(e.target.value) })} aria-label="Dəyər" />
        <input type="number" className="input !py-2" placeholder="Min. sifariş" value={p.minOrder} onChange={(e) => setP({ ...p, minOrder: Number(e.target.value) })} aria-label="Min sifariş" />
        <input type="date" className="input !py-2" value={p.expiresAt?.slice(0, 10) ?? ''} onChange={(e) => setP({ ...p, expiresAt: e.target.value ? `${e.target.value}T23:59:59` : null })} aria-label="Bitmə tarixi" />
        <button className="btn-primary !py-2 md:col-span-6 md:justify-self-start" onClick={() => save(p)}>+ Yarat</button>
      </div>
      <ul className="space-y-2 text-sm">
        {(q.data ?? []).map(promoFromRow).map((x) => (
          <li key={x.code} className="flex flex-wrap items-center gap-3 rounded-xl bg-ink-900/60 p-3">
            <span className="font-mono text-sushi">{x.code}</span>
            <span>{x.type === 'percent' ? `${x.value}%` : money(x.value)}</span>
            <span className="text-ivory-400">min. {money(x.minOrder)}</span>
            {x.expiresAt && <span className="text-ivory-400">bitir: {x.expiresAt.slice(0, 10)}</span>}
            <label className="ml-auto flex items-center gap-1 text-xs"><input type="checkbox" checked={Boolean(x.firstOrderOnly)} onChange={(e) => save({ ...x, firstOrderOnly: e.target.checked })} className="accent-[#F67626]" />Yalnız ilk sifariş</label>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={x.active} onChange={(e) => save({ ...x, active: e.target.checked })} className="accent-[#F67626]" />Aktiv</label>
            <button className="text-xs text-ivory-400 hover:text-shu" onClick={() => del(x.code)}>Sil</button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ImportDefaults({ sb }: { sb: SB }) {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async (overwrite: boolean) => {
    if (overwrite && !confirm('Mövcud məhsul, ərazi və filial məlumatları standart dəyərlərlə əvəz olunacaq. Davam edilsin?')) return;
    setBusy(true);
    const opts = { onConflict: undefined as string | undefined, ignoreDuplicates: !overwrite };
    const out: string[] = [];
    const steps: [string, string, any[]][] = [
      ['products', 'Məhsullar', defaultProducts.map(productToRow)],
      ['delivery_zones', 'Ərazilər', defaultZones.map(zoneToRow)],
      ['branches', 'Filiallar', defaultBranches.map(branchToRow)],
      ['promo_codes', 'Promo kodlar', defaultPromos.map(promoToRow)],
    ];
    for (const [table, label, rows] of steps) {
      const { error } = await sb.from(table).upsert(rows, opts);
      out.push(error ? `✕ ${label}: ${error.message}` : `✓ ${label}: ${rows.length} sətir`);
    }
    setLog(out);
    setBusy(false);
  };
  return (
    <Panel title="Standart məlumatlar">
      <p className="mb-4 max-w-2xl text-sm text-ivory-400">
        src/data qovluğundakı başlanğıc kataloqu (məhsullar, çatdırılma əraziləri, filiallar, promo kod) verilənlər bazasına yükləyir. “Yalnız yeniləri” mövcud redaktələrə toxunmur.
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => run(false)}>Yalnız yeniləri yüklə</button>
        <button className="btn-ghost" disabled={busy} onClick={() => run(true)}>Hamısını əvəz et</button>
      </div>
      {log.length > 0 && <ul className="mt-4 space-y-1 text-sm">{log.map((l) => <li key={l}>{l}</li>)}</ul>}
    </Panel>
  );
}
