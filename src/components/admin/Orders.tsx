'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { money, fmtDate, cx } from '@/lib/format';
import { flowError, PAYMENT_STATUS, type CakePayment } from '@/lib/cake';
import { Panel, ErrorNote, STATUS, useQuery, isoDay, daysAgo, toCSV, download, type SB } from './shared';

export function Orders({ sb, branches }: { sb: SB; branches: { id: string; name: string }[] }) {
  const [status, setStatus] = useState('active');
  const [branch, setBranch] = useState('');
  const [from, setFrom] = useState(isoDay(daysAgo(7)));
  // empty = up to now: a page left open past midnight keeps showing new orders
  const [to, setTo] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [live, setLive] = useState(0);

  const q = useQuery<any[]>(async () => {
    let query = sb.from('orders').select('*, order_items(*), cake_orders(*)').gte('created_at', `${from}T00:00:00+04:00`).order('created_at', { ascending: false }).limit(500);
    if (to) query = query.lte('created_at', `${to}T23:59:59.999+04:00`);
    if (status === 'active') query = query.in('status', ['new', 'confirmed', 'preparing', 'ready', 'on_the_way']);
    else if (status !== 'all') query = query.eq('status', status);
    if (branch) query = query.eq('branch_id', branch);
    return query;
  }, [status, branch, from, to, live]);

  // realtime new-order alerts
  useEffect(() => {
    const ch = sb
      .channel('orders-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, () => {
        setLive((n) => n + 1);
        try {
          const ctx = new AudioContext();
          const o = ctx.createOscillator();
          o.connect(ctx.destination);
          o.frequency.value = 880;
          o.start();
          o.stop(ctx.currentTime + 0.25);
        } catch {}
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [sb]);

  const update = async (id: string, s: string) => {
    const { error } = await sb.from('orders').update({ status: s }).eq('id', id);
    if (error) alert(flowError(error.message));
    else q.setData((d) => d?.map((o) => (o.id === id ? { ...o, status: s } : o)) ?? d);
  };

  const exportCsv = () =>
    download(
      `sifarisler-${from}-${to || isoDay(new Date())}.csv`,
      toCSV((q.data ?? []).map((o) => ({ nomre: o.order_number, tarix: fmtDate(o.created_at), musteri: o.customer_name, telefon: o.phone, unvan: o.address, erazi: o.zone_name, filial: o.branch_id, status: STATUS[o.status]?.label, mebleg: o.total })))
    );

  const cakeOf = (o: any) => (Array.isArray(o.cake_orders) ? o.cake_orders[0] : o.cake_orders) ?? null;
  const branchName = (id: string) => branches.find((b) => b.id === id)?.name.replace('Sushi Banito – ', '') ?? id;

  return (
    <Panel
      title="Sifarişlər"
      actions={
        <>
          <button className="btn-ghost !px-4 !py-2 text-xs" onClick={() => q.reload()}>Yenilə</button>
          <button className="btn-ghost !px-4 !py-2 text-xs" onClick={exportCsv}>CSV</button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap gap-2">
        {[['active', 'Aktiv'], ['new', 'Yeni'], ['completed', 'Tamamlanan'], ['cancelled', 'Ləğv edilən'], ['all', 'Hamısı']].map(([k, l]) => (
          <button key={k} onClick={() => setStatus(k)} className={cx('chip !py-1.5 text-xs', status === k && 'chip-active')}>{l}</button>
        ))}
        <select className="input !w-auto !py-1.5 text-xs" value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Filial">
          <option value="">Bütün filiallar</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <input type="date" className="input !w-auto !py-1.5 text-xs" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Başlanğıc" />
        <input type="date" className="input !w-auto !py-1.5 text-xs" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Son" />
      </div>
      <ErrorNote error={q.error} />
      {q.loading && !q.data ? <div className="shimmer h-40 rounded-2xl" /> : null}
      {q.data && q.data.length === 0 && <p className="py-10 text-center text-sm text-ivory-400">Sifariş tapılmadı</p>}
      <div className="space-y-2">
        {q.data?.map((o) => (
          <div key={o.id} className="rounded-2xl border border-ivory/5 bg-ink-900/60">
            <button onClick={() => setOpen(open === o.id ? null : o.id)} className="grid w-full grid-cols-2 items-center gap-2 p-4 text-left text-sm lg:grid-cols-[90px_1fr_1fr_140px_110px_130px]">
              <span className="font-display text-lg text-sushi">№{o.order_number}</span>
              <span className="truncate">{o.customer_name}<span className="block text-xs text-ivory-400">{o.phone}</span></span>
              <span className="hidden truncate text-ivory-400 md:block">{o.zone_name} · {branchName(o.branch_id)}</span>
              <span className="hidden text-xs text-ivory-400 md:block">{fmtDate(o.created_at)}</span>
              <span className="font-display">{money(Number(o.total))}</span>
              <span className="flex flex-wrap gap-1.5"><span className={cx('rounded-full px-3 py-1 text-xs', STATUS[o.status]?.cls)}>{cakeOf(o) && o.status === 'confirmed' ? 'Təsdiqləndi' : STATUS[o.status]?.label}</span>{cakeOf(o) && <span className="rounded-full border border-ivory/20 px-3 py-1 text-xs">Tort: {PAYMENT_STATUS[(cakeOf(o).payment_status ?? 'none') as CakePayment].admin}</span>}</span>
            </button>
            {open === o.id && (
              <div className="grid gap-5 border-t border-ivory/5 p-4 text-sm md:grid-cols-2">
                <div className="space-y-1">
                  <p><span className="text-ivory-400">Ünvan:</span> {o.address}{o.apartment ? `, ${o.apartment}` : ''}</p>
                  <p><span className="text-ivory-400">Ərazi:</span> {o.zone_name}</p>
                  <p><span className="text-ivory-400">Filial:</span> {branchName(o.branch_id)}</p>
                  {o.notes && <p><span className="text-ivory-400">Qeyd:</span> {o.notes}</p>}
                  {o.promo_code && <p><span className="text-ivory-400">Promo:</span> {o.promo_code}</p>}
                  <div className="flex flex-wrap gap-2 pt-3">
                    <a className="btn-ghost !px-4 !py-2 text-xs" href={`tel:${o.phone}`}>Zəng et</a>
                    <a className="btn-ghost !px-4 !py-2 text-xs" target="_blank" rel="noreferrer" href={`https://wa.me/${String(o.phone).replace(/\D/g, '')}`}>WhatsApp</a>
                  </div>
                </div>
                <div>
                  <ul className="space-y-1">
                    {o.order_items.map((i: any) => (
                      <li key={i.id} className="flex justify-between gap-2">
                        <span>{i.product_name} × {i.qty}{i.group_label && <span className="text-xs text-leaf"> · {i.group_label}</span>}</span>
                        <span>{money(Number(i.line_total))}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 space-y-0.5 border-t border-ivory/5 pt-3 text-xs text-ivory-400">
                    <p>Parça: {o.pieces} · Məhsullar: {money(Number(o.subtotal))} · Endirim: {money(Number(o.discount))} · Çatdırılma: {money(Number(o.delivery_fee))}</p>
                  </div>
                  {cakeOf(o) ? <p className="mt-4 rounded-xl border border-ivory/10 p-3 text-xs text-ivory-200">Bu sifarişdə sushi tort var. Təsdiq, ödəniş və status “Sushi tortları” bölməsində idarə olunur.</p> :
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {Object.entries(STATUS).map(([k, s]) => (
                      <button key={k} onClick={() => update(o.id, k)} className={cx('rounded-full px-3 py-1.5 text-xs transition', o.status === k ? s.cls : 'border border-ivory/10 text-ivory-400 hover:border-ivory/40')}>
                        {s.label}
                      </button>
                    ))}
                  </div>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}
