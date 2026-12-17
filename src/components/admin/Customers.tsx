'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { money, fmtDate, cx } from '@/lib/format';
import { Panel, ErrorNote, useQuery, toCSV, download, Stat, type SB } from './shared';

type Segment = 'new' | 'returning' | 'loyal' | 'inactive';
const SEG: Record<Segment, { label: string; cls: string }> = {
  new: { label: 'Yeni', cls: 'bg-sky-400/15 text-sky-300' },
  returning: { label: 'Qayıdan', cls: 'bg-amber-400/15 text-amber-300' },
  loyal: { label: 'Sadiq', cls: 'bg-emerald-400/15 text-emerald-300' },
  inactive: { label: 'Passiv', cls: 'bg-shu/20 text-red-300' },
};

export function Customers({ sb }: { sb: SB }) {
  const q = useQuery<any[]>(async () => sb.from('customer_stats').select('*').order('last_order_at', { ascending: false, nullsFirst: false }), []);
  const camps = useQuery<any[]>(async () => sb.from('campaigns').select('*').order('created_at', { ascending: false }).limit(20), []);
  const [inactiveDays, setInactiveDays] = useState(30);
  const [loyalMin, setLoyalMin] = useState(5);
  const [seg, setSeg] = useState<Segment | 'all'>('all');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('Sizi darıxmışıq!');
  const [message, setMessage] = useState('Salam {ad}! Sushi Banito sizi darıxıb 🍣 Növbəti sifarişinizə {kod} kodu ilə xüsusi endirim.');
  const [promo, setPromo] = useState('');
  const [recipients, setRecipients] = useState<any[] | null>(null);

  const segmentOf = (c: any): Segment => {
    const last = c.last_order_at ? (Date.now() - new Date(c.last_order_at).getTime()) / 86400000 : Infinity;
    if (last > inactiveDays) return 'inactive';
    if (c.orders_count >= loyalMin) return 'loyal';
    if (c.orders_count >= 2) return 'returning';
    return 'new';
  };

  const rows = useMemo(() => (q.data ?? []).filter((c) => c.orders_count > 0).map((c) => ({ ...c, segment: segmentOf(c) })), [q.data, inactiveDays, loyalMin]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = rows.reduce((m, r) => ({ ...m, [r.segment]: (m[r.segment] ?? 0) + 1 }), {} as Record<string, number>);
  const list = rows.filter((r) => (seg === 'all' || r.segment === seg) && (r.name + r.phone).toLowerCase().includes(search.toLowerCase()));

  const personalise = (c: any) => message.replace(/\{ad\}/g, c.name.split(' ')[0]).replace(/\{kod\}/g, promo || '');

  const createCampaign = async () => {
    if (seg === 'all') return alert('Kampaniya üçün seqment seçin');
    const target = rows.filter((r) => r.segment === seg);
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from('campaigns').insert({ title, segment: seg, inactive_days: inactiveDays, message, promo_code: promo || null, recipients: target.length, created_by: u.user?.id });
    if (error) return alert(error.message);
    setRecipients(target);
    camps.reload();
  };

  const totalLtv = rows.reduce((s, r) => s + Number(r.total_spent), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Müştərilər" value={String(rows.length)} />
        {(Object.keys(SEG) as Segment[]).map((s) => <Stat key={s} label={SEG[s].label} value={String(counts[s] ?? 0)} />)}
      </div>
      <Panel
        title="Müştəri bazası (CRM)"
        actions={<button className="btn-ghost !px-4 !py-2 text-xs" onClick={() => download('musteriler.csv', toCSV(list.map((r) => ({ ad: r.name, telefon: r.phone, sifaris: r.orders_count, xerclenen: r.total_spent, ilk: r.first_order_at, son: r.last_order_at, seqment: SEG[r.segment as Segment].label }))))}>CSV</button>}
      >
        <ErrorNote error={q.error} />
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          {(['all', 'new', 'returning', 'loyal', 'inactive'] as const).map((s) => (
            <button key={s} onClick={() => setSeg(s)} className={cx('chip !py-1.5 text-xs', seg === s && 'chip-active')}>{s === 'all' ? 'Hamısı' : SEG[s].label}</button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-xs text-ivory-400">Passiv sayılır (gün):<input type="number" min={1} className="input !w-20 !py-1.5" value={inactiveDays} onChange={(e) => setInactiveDays(Number(e.target.value) || 30)} /></label>
          <label className="flex items-center gap-2 text-xs text-ivory-400">Sadiq (min. sifariş):<input type="number" min={2} className="input !w-20 !py-1.5" value={loyalMin} onChange={(e) => setLoyalMin(Number(e.target.value) || 5)} /></label>
        </div>
        <input className="input mb-4 !w-72 !py-2 text-sm" placeholder="Ad və ya telefon…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-ivory-400">
              <tr><th className="p-2">Müştəri</th><th className="p-2">Sifariş</th><th className="p-2">Ümumi xərc</th><th className="p-2">Orta çek</th><th className="p-2">Tezlik</th><th className="p-2">İlk</th><th className="p-2">Son</th><th className="p-2">Seqment</th></tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className="border-t border-ivory/5">
                  <td className="p-2">{r.name}<span className="block text-xs text-ivory-400">{r.phone}</span></td>
                  <td className="p-2">{r.orders_count}</td>
                  <td className="p-2">{money(Number(r.total_spent))}</td>
                  <td className="p-2">{money(Number(r.avg_order_value))}</td>
                  <td className="p-2 text-ivory-400">{r.avg_days_between_orders ? `${Number(r.avg_days_between_orders).toFixed(1)} gün` : '—'}</td>
                  <td className="p-2 text-xs text-ivory-400">{r.first_order_at ? fmtDate(r.first_order_at) : '—'}</td>
                  <td className="p-2 text-xs text-ivory-400">{r.last_order_at ? fmtDate(r.last_order_at) : '—'}</td>
                  <td className="p-2"><span className={cx('rounded-full px-2.5 py-1 text-xs', SEG[r.segment as Segment].cls)}>{SEG[r.segment as Segment].label}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && !q.loading && <p className="py-8 text-center text-sm text-ivory-400">Müştəri yoxdur</p>}
        </div>
        <p className="mt-4 text-xs text-ivory-400">Ümumi müştəri dəyəri (LTV cəmi): {money(totalLtv)}</p>
      </Panel>

      <Panel title="Kampaniya hazırla">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div><label className="label">Seqment</label>
              <select className="input" value={seg} onChange={(e) => setSeg(e.target.value as Segment)}>
                <option value="all">— seçin —</option>
                {(Object.keys(SEG) as Segment[]).map((s) => <option key={s} value={s}>{SEG[s].label} ({counts[s] ?? 0})</option>)}
              </select></div>
            <div><label className="label">Başlıq</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div><label className="label">Promo kod (istəyə görə)</label><input className="input uppercase" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} /></div>
            <div><label className="label">Mesaj — {'{ad}'} və {'{kod}'} avtomatik əvəz olunur</label><textarea rows={4} className="input" value={message} onChange={(e) => setMessage(e.target.value)} /></div>
            <button className="btn-primary" onClick={createCampaign}>Kampaniyanı yarat və alıcı siyahısını göstər</button>
            <p className="text-xs text-ivory-400">Mesajlar avtomatik göndərilmir: hər müştəri üçün hazır WhatsApp linki açılır, siz özünüz göndərirsiniz.</p>
          </div>
          <div>
            {recipients ? (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm">{recipients.length} alıcı</p>
                  <button className="text-xs text-sushi underline" onClick={() => download('kampaniya.csv', toCSV(recipients.map((r) => ({ ad: r.name, telefon: r.phone, mesaj: personalise(r) }))))}>CSV yüklə</button>
                </div>
                <ul className="max-h-[420px] space-y-2 overflow-y-auto">
                  {recipients.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-ink-900/60 p-3 text-sm">
                      <span>{r.name}<span className="block text-xs text-ivory-400">{r.phone}</span></span>
                      <a className="rounded-full bg-[#25D366] px-3 py-1.5 text-xs text-ink" target="_blank" rel="noreferrer" href={`https://wa.me/${String(r.phone).replace(/\D/g, '')}?text=${encodeURIComponent(personalise(r))}`}>WhatsApp</a>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div>
                <p className="label">Son kampaniyalar</p>
                <ul className="space-y-2 text-sm">
                  {(camps.data ?? []).map((c) => (
                    <li key={c.id} className="rounded-xl bg-ink-900/60 p-3">{c.title} <span className="text-xs text-ivory-400">· {SEG[c.segment as Segment]?.label} · {c.recipients} alıcı · {fmtDate(c.created_at)}</span></li>
                  ))}
                  {!camps.data?.length && <li className="text-ivory-400">Hələ kampaniya yoxdur</li>}
                </ul>
              </div>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
