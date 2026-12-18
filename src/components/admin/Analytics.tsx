'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { money, cx } from '@/lib/format';
import { Panel, ErrorNote, Stat, Bars, useQuery, daysAgo, isoDay, type SB } from './shared';

type Gran = 'day' | 'week' | 'month';

const weekKey = (d: Date) => {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  return isoDay(x);
};

export function Analytics({ sb, branches }: { sb: SB; branches: { id: string; name: string }[] }) {
  const [range, setRange] = useState(30);
  const [gran, setGran] = useState<Gran>('day');
  const q = useQuery<any[]>(
    async () => sb.from('orders').select('id,total,created_at,branch_id,status,customer_id,order_items(product_name,qty,line_total)').gte('created_at', daysAgo(range).toISOString()).neq('status', 'cancelled').order('created_at').limit(5000),
    [range]
  );

  const s = useMemo(() => {
    const orders = q.data ?? [];
    const revenue = orders.reduce((a, o) => a + Number(o.total), 0);
    const buckets = new Map<string, number>();
    const today = new Date();
    if (gran === 'day') for (let i = Math.min(range, 60) - 1; i >= 0; i--) buckets.set(isoDay(daysAgo(i)), 0);
    orders.forEach((o) => {
      const d = new Date(o.created_at);
      const k = gran === 'day' ? isoDay(d) : gran === 'week' ? weekKey(d) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.set(k, (buckets.get(k) ?? 0) + Number(o.total));
    });
    const series = [...buckets.entries()].sort().map(([k, v]) => ({ label: gran === 'month' ? k : k.slice(5), value: v }));
    const products = new Map<string, { qty: number; revenue: number }>();
    orders.forEach((o) => o.order_items.forEach((i: any) => {
      const p = products.get(i.product_name) ?? { qty: 0, revenue: 0 };
      products.set(i.product_name, { qty: p.qty + i.qty, revenue: p.revenue + Number(i.line_total) });
    }));
    const top = [...products.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
    const byBranch = branches.map((b) => ({ label: b.name.replace('Sushi Banito – ', ''), value: orders.filter((o) => o.branch_id === b.id).reduce((a, o) => a + Number(o.total), 0) }));
    const todayRev = orders.filter((o) => isoDay(new Date(o.created_at)) === isoDay(today)).reduce((a, o) => a + Number(o.total), 0);
    const weekRev = orders.filter((o) => new Date(o.created_at) >= daysAgo(7)).reduce((a, o) => a + Number(o.total), 0);
    const monthRev = orders.filter((o) => new Date(o.created_at) >= daysAgo(30)).reduce((a, o) => a + Number(o.total), 0);
    const customers = new Set(orders.map((o) => o.customer_id)).size;
    return { revenue, count: orders.length, aov: orders.length ? revenue / orders.length : 0, series, top, byBranch, todayRev, weekRev, monthRev, customers };
  }, [q.data, gran, range, branches]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[7, 30, 90, 365].map((r) => <button key={r} onClick={() => setRange(r)} className={cx('chip !py-1.5 text-xs', range === r && 'chip-active')}>Son {r} gün</button>)}
      </div>
      <ErrorNote error={q.error} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bu gün" value={money(s.todayRev)} />
        <Stat label="Son 7 gün" value={money(s.weekRev)} />
        <Stat label="Son 30 gün" value={money(s.monthRev)} />
        <Stat label={`Dövr gəliri (${range} gün)`} value={money(s.revenue)} />
        <Stat label="Sifarişlər" value={String(s.count)} />
        <Stat label="Orta çek" value={money(s.aov)} />
        <Stat label="Unikal müştəri" value={String(s.customers)} />
        <Stat label="Ləğv edilənlər" value="xaric" sub="Hesablamalara daxil deyil" />
      </div>
      <Behaviour sb={sb} range={range} />
      <Panel
        title="Satış dinamikası"
        actions={(['day', 'week', 'month'] as Gran[]).map((g) => (
          <button key={g} onClick={() => setGran(g)} className={cx('chip !py-1.5 text-xs', gran === g && 'chip-active')}>{g === 'day' ? 'Günlük' : g === 'week' ? 'Həftəlik' : 'Aylıq'}</button>
        ))}
      >
        <Bars data={s.series} format={(n) => money(n)} />
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Ən populyar məhsullar">
          <ol className="space-y-2 text-sm">
            {s.top.map(([name, v], i) => (
              <li key={name} className="flex items-center gap-3">
                <span className="w-5 text-ivory-400">{i + 1}</span>
                <span className="flex-1">{name}</span>
                <span className="text-ivory-400">{v.qty} ədəd</span>
                <span className="w-24 text-right">{money(v.revenue)}</span>
              </li>
            ))}
            {!s.top.length && <li className="text-ivory-400">Məlumat yoxdur</li>}
          </ol>
        </Panel>
        <Panel title="Filiallar üzrə gəlir">
          <Bars data={s.byBranch} height={140} format={(n) => money(n)} />
        </Panel>
      </div>
    </div>
  );
}

/** Visitor behaviour from the site's own anonymous events (counted only since tracking went live; opted-out visitors are not counted). */
function Behaviour({ sb, range }: { sb: SB; range: number }) {
  const m = useQuery<any>(async () => sb.rpc('site_metrics', { p_days: range }), [range]);
  const d = m.data;
  const pct = (v: any) => (v === null || v === undefined ? '—' : `${v}%`);
  const dur = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)} dəq ${Math.round(sec % 60)} san` : `${Math.round(sec)} san`);
  return (
    <Panel title="Ziyarətçi davranışı">
      <ErrorNote error={m.error} />
      {!d ? (
        <div className="shimmer h-24 rounded-2xl" />
      ) : !d.sessions ? (
        <p className="text-sm text-ivory-400">Bu dövr üçün hələ məlumat yoxdur. Saytda anonim sayğac yenicə işə düşüb, rəqəmlər ziyarətlər oldukca görünəcək.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Ziyarətçilər" value={String(d.visitors)} sub={`${d.new_visitors} yeni · ${d.returning_visitors} geri qayıdan`} />
          <Stat label="Ziyarətlər" value={String(d.sessions)} sub={`Orta: ${dur(Number(d.avg_session_seconds))}`} />
          <Stat label="Məhsul baxışı / ziyarət" value={String(d.product_views_per_session)} />
          <Stat label="Səbətə əlavə" value={pct(d.add_to_cart_rate)} sub="Ziyarətlərin payı" />
          <Stat label="Checkout başlanğıcı" value={String(d.checkout_starts)} />
          <Stat label="Checkout tamamlanma" value={pct(d.checkout_completion_rate)} />
          <Stat label="Səbəti yarımçıq qoyma" value={pct(d.cart_abandonment_rate)} />
          <Stat label="Təkrar alış (müştəri)" value={pct(d.repeat_purchase_rate)} sub={`${d.customers_with_orders} müştəri sifariş verib`} />
        </div>
      )}
      <p className="mt-4 text-xs text-ivory-400">Mənbə: saytın öz anonim sayğacı (cookie, IP, şəxsi məlumat yoxdur). Statistikadan imtina edən ziyarətçilər sayılmır, ona görə rəqəmlər real trafikdən bir qədər az ola bilər.</p>
    </Panel>
  );
}
