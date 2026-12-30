'use client';
import { fmtDay } from '@/lib/dates';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isSupabaseConfigured, rpc } from '@/lib/backend';
import { money } from '@/lib/format';
import { useUI, type PastOrder } from '@/store/ui';
import { useCart } from '@/store/cart';
import { useCatalog } from '@/store/catalog';
import type { CartLine } from '@/lib/types';
import { CAKE_STATUS, newRef, PAYMENT_STATUS, type CakePayment } from '@/lib/cake';

const STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: 'Operator təsdiqi gözlənilir', tone: 'text-ivory-200' },
  confirmed: { label: 'Filiala göndərildi', tone: 'text-kin' },
  preparing: { label: 'Hazırlanır', tone: 'text-sushi' },
  ready: { label: 'Hazırdır', tone: 'text-sushi' },
  on_the_way: { label: 'Kuryerdə', tone: 'text-sushi' },
  completed: { label: 'Çatdırıldı', tone: 'text-leaf' },
  cancelled: { label: 'Ləğv edildi', tone: 'text-red-300' },
};

const date = fmtDay;

/** Adds the lines of a past order back to the cart; items no longer on the menu are skipped and counted. */
export function reorder(lines: CartLine[]): { added: number; skipped: number } {
  const byId = useCatalog.getState().byId;
  const ok = (id: string) => byId[id] && byId[id].active !== false;
  const uid = () => Math.random().toString(36).slice(2, 10);
  let skipped = 0;
  const fresh: CartLine[] = [];
  for (const l of lines) {
    if (l.type === 'product') {
      if (ok(l.productId)) fresh.push({ ...l, key: uid() });
      else skipped++;
    } else if (l.type === 'cake') {
      // a new cake: its own id, and the date has to be chosen again
      if (l.design.items.every((c) => ok(c.productId))) fresh.push({ ...l, key: uid(), design: { ...l.design, ref: newRef(), date: '', time: '' } });
      else skipped++;
    } else {
      const components = l.components.filter((c) => ok(c.productId));
      if (components.length === l.components.length) fresh.push({ ...l, key: uid(), components });
      else skipped++;
    }
  }
  const { addProduct } = useCart.getState();
  for (const l of fresh) {
    if (l.type === 'product') addProduct(l.productId, l.qty);
    else useCart.setState((s) => ({ lines: [...(l.type === 'cake' ? s.lines.filter((x) => x.type !== 'cake') : s.lines), l] }));
  }
  return { added: fresh.length, skipped };
}

function OrderRow({ o }: { o: PastOrder }) {
  const [status, setStatus] = useState<string | null>(null);
  const [pay, setPay] = useState<CakePayment | null>(null);
  // the operator may have agreed on another price with the customer
  const [total, setTotal] = useState(o.total);
  const byId = useCatalog((s) => s.byId);
  const notify = useUI((s) => s.notify);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const removeOrder = useUI((s) => s.removeOrder);

  useEffect(() => {
    if (!isSupabaseConfigured || !o.token) return;
    let alive = true;
    rpc<{ status: string; total?: number; cake?: { payment_status: CakePayment } }>('track_order', { p_token: o.token }).then(({ data, error }) => {
      if (!alive || error) return;
      // no such order any more: the operator deleted it
      setStatus(data ? data.status : 'cancelled');
      setPay(data?.cake?.payment_status ?? null);
      if (data?.total != null) setTotal(Number(data.total));
    });
    return () => {
      alive = false;
    };
  }, [o.token]);

  const names = o.lines
    .map((l) => (l.type === 'product' ? `${byId[l.productId]?.name ?? 'Məhsul'} ×${l.qty}` : l.type === 'cake' ? 'Sushi tortu' : `${l.name} ×${l.qty}`))
    .join(', ');
  const st = status ? STATUS[status] : null;
  const live = status && !['completed', 'cancelled'].includes(status);

  return (
    <li className="card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-bold">{o.number ? `Sifariş №${o.number}` : 'WhatsApp sifarişi'}</p>
          <p className="text-xs text-ivory-400">{date(o.at)}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-lg font-bold">{money(total)}</p>
          {st && status && <p className={`text-xs font-semibold ${st.tone}`}>{pay ? CAKE_STATUS[status] : st.label}</p>}
          {pay && (status !== 'cancelled' || pay === 'paid' || pay === 'refunded') && <p className="text-xs text-ivory-400">{PAYMENT_STATUS[pay].label}</p>}
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-ivory-200">{names}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className="btn-primary !px-4 !py-2 text-sm"
          onClick={() => {
            const r = reorder(o.lines);
            if (!r.added) return notify('Bu sifarişdəki məhsullar artıq menyuda yoxdur');
            notify(r.skipped ? `Səbətə əlavə olundu · ${r.skipped} məhsul artıq menyuda yoxdur` : 'Səbətə əlavə olundu');
            setCartOpen(true);
          }}
        >
          Təkrar sifariş
        </button>
        {o.token && status !== 'cancelled' && (
          <Link href={`/track?t=${o.token}`} className="btn-ghost !px-4 !py-2 text-sm">
            {live ? 'Canlı izlə' : 'Ətraflı'}
          </Link>
        )}
        <button className="ml-auto text-xs text-ivory-400 hover:text-ivory" onClick={() => removeOrder(o.at)} aria-label="Siyahıdan sil">
          Siyahıdan sil
        </button>
      </div>
    </li>
  );
}

export function MyOrders() {
  const orders = useUI((s) => s.orders);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return (
    <div className="container-x pb-24 pt-28 md:pt-36">
      <p className="eyebrow mb-3">Sifariş tarixçəsi</p>
      <h1 className="h-display mb-3 text-4xl md:text-6xl">Sifarişlərim</h1>
      <p className="mb-10 max-w-xl text-sm text-ivory-400">
        Bu cihazdan verdiyiniz sifarişlər burada saxlanılır. Hesab açmağa ehtiyac yoxdur. Başqa cihazdakı sifarişi tapmaq üçün{' '}
        <Link href="/track" className="text-sushi underline underline-offset-4">sifariş nömrəsi və telefonla axtarın</Link>.
      </p>
      {!mounted ? (
        <div className="shimmer h-40 rounded-3xl" />
      ) : orders.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {orders.map((o) => (
            <OrderRow key={o.at} o={o} />
          ))}
        </ul>
      ) : (
        <div className="card p-8 text-center">
          <p className="text-ivory-200">Bu cihazda hələ sifariş yoxdur.</p>
          <Link href="/menu" className="btn-primary mt-5 inline-flex">Menyuya bax</Link>
        </div>
      )}
    </div>
  );
}
