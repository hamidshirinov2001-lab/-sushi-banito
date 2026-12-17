'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { getSupabase } from '@/lib/supabase';
import { money, cx } from '@/lib/format';
import { PAYMENT_LABEL } from '@/lib/whatsapp';
import { useUI } from '@/store/ui';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Tracked {
  order_number: number;
  status: string;
  status_times: Record<string, string>;
  created_at: string;
  customer_name: string;
  address: string;
  apartment: string | null;
  zone_name: string | null;
  branch: string | null;
  branch_phone: string | null;
  payment: keyof typeof PAYMENT_LABEL;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  pieces: number;
  promo_code: string | null;
  notes: string | null;
  items: { name: string; qty: number; unit_price: number; line_total: number; group: string | null }[];
}

const STEPS = [
  { key: 'confirmed', label: 'Filiala göndərildi', sub: 'Qəbz filialın mətbəxinə çatdı', icon: '🧾', match: ['new', 'confirmed'] },
  { key: 'preparing', label: 'Hazırlanır', sub: 'Aşpazlar sifarişinizi hazırlayır', icon: '🔪', match: ['preparing'] },
  { key: 'ready', label: 'Hazırdır', sub: 'Qablaşdırılıb, kuryer gözlənilir', icon: '🍱', match: ['ready'] },
  { key: 'on_the_way', label: 'Kuryerdə', sub: 'Sifariş yoldadır', icon: '🛵', match: ['on_the_way'] },
  { key: 'completed', label: 'Çatdırıldı', sub: 'Nuş olsun!', icon: '✓', match: ['completed'] },
];

const hm = (s?: string) => (s ? new Date(s).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' }) : '');

function Lookup() {
  const router = useRouter();
  const [no, setNo] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    const { data } = await sb.rpc('track_lookup', { p_number: Number(no.replace(/\D/g, '')), p_phone: phone });
    setBusy(false);
    if (data) router.replace(`/track?t=${data}`);
    else setErr('Sifariş tapılmadı. Nömrəni və telefonu yoxlayın.');
  };
  return (
    <form onSubmit={go} className="card mx-auto max-w-md space-y-4 p-6 md:p-8">
      <h2 className="font-display text-2xl font-bold">Sifarişi tap</h2>
      <div>
        <label className="label" htmlFor="tno">Sifariş nömrəsi</label>
        <input id="tno" className="input" inputMode="numeric" placeholder="məs. 1003" value={no} onChange={(e) => setNo(e.target.value)} required />
      </div>
      <div>
        <label className="label" htmlFor="tph">Telefon nömrəsi</label>
        <input id="tph" className="input" type="tel" inputMode="tel" placeholder="+994 50 000 00 00" value={phone} onChange={(e) => setPhone(e.target.value)} required />
      </div>
      {err && <p className="text-sm text-red-300">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : 'İzlə'}</button>
    </form>
  );
}

export function Track() {
  const params = useSearchParams();
  const token = params.get('t');
  const [o, setO] = useState<Tracked | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  const [updated, setUpdated] = useState<Date | null>(null);
  const last = useUI((s) => s.lastOrder);

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb || !token) return setState('missing');
    const { data, error } = await sb.rpc('track_order', { p_token: token });
    if (error) return setState('error');
    if (!data) return setState('missing');
    setO(data as Tracked);
    setUpdated(new Date());
    setState('ok');
  }, [token]);

  useEffect(() => {
    if (!token) {
      setState('missing');
      return;
    }
    load();
  }, [token, load]);

  // live updates every 15 s until the order is finished
  useEffect(() => {
    if (!o || o.status === 'completed' || o.status === 'cancelled') return;
    const id = setInterval(load, 15000);
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [o, load]);

  if (!token || state === 'missing')
    return (
      <div className="container-x pb-24 pt-28 md:pt-36">
        <p className="eyebrow mb-3">Sifariş izləmə</p>
        <h1 className="h-display mb-10 text-4xl md:text-6xl">Sifarişim harada?</h1>
        {token && <p className="mb-6 text-ivory-400">Bu link üzrə sifariş tapılmadı.</p>}
        {last?.trackToken && last.trackToken !== token && (
          <Link href={`/track?t=${last.trackToken}`} className="btn-primary mb-8">Son sifarişimi aç{last.orderNumber ? ` (№${last.orderNumber})` : ''} →</Link>
        )}
        <Lookup />
      </div>
    );
  if (state === 'loading' || !o) return <div className="container-x pt-32"><div className="shimmer h-96 rounded-3xl" /></div>;
  if (state === 'error') return <div className="container-x pt-32 text-center text-ivory-400">Bağlantı xətası. Səhifəni yeniləyin.</div>;

  const cancelled = o.status === 'cancelled';
  const idx = cancelled ? -1 : STEPS.findIndex((s) => s.match.includes(o.status));
  const timeOf = (k: string) => o.status_times?.[k] || (k === 'confirmed' ? o.status_times?.new : undefined);

  return (
    <div className="container-x pb-24 pt-28 md:pt-36 print:p-0">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <p className="eyebrow mb-3">Sifariş izləmə</p>
          <h1 className="h-display text-4xl md:text-6xl">Sifariş №{o.order_number}</h1>
          <p className="mt-2 text-sm text-ivory-400">
            {o.customer_name && `${o.customer_name}, `}qəbul edilib {hm(o.created_at)} · {o.branch}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="btn-ghost">🖨 Qəbzi çap et</button>
          {o.branch_phone && <a href={`tel:${o.branch_phone.replace(/\s/g, '')}`} className="btn-ghost">📞 Filiala zəng</a>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        {/* timeline */}
        <section className="card p-6 md:p-8 print:hidden">
          {cancelled ? (
            <div className="rounded-2xl bg-shu/20 p-6 text-center">
              <p className="font-display text-2xl font-bold">Sifariş ləğv edildi</p>
              <p className="mt-2 text-sm text-ivory-200">Suallarınız üçün filiala zəng edin.</p>
            </div>
          ) : (
            <ol className="relative space-y-1">
              {STEPS.map((s, i) => {
                const done = i < idx || (i === idx && s.key === 'completed');
                const now = i === idx && s.key !== 'completed';
                return (
                  <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < STEPS.length - 1 && <span className={cx('absolute left-6 top-12 h-[calc(100%-36px)] w-0.5', i < idx ? 'bg-sushi' : 'bg-ivory/10')} />}
                    <motion.span
                      animate={now ? { scale: [1, 1.12, 1] } : {}}
                      transition={{ repeat: Infinity, duration: 1.6 }}
                      className={cx('relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full text-xl', done ? 'bg-sushi text-white' : now ? 'bg-sushi/20 ring-2 ring-sushi' : 'bg-ink-700 text-ivory/40')}
                    >
                      {done && s.key !== 'completed' ? '✓' : s.icon}
                    </motion.span>
                    <div className="pt-1.5">
                      <p className={cx('font-semibold', i > idx && 'text-ivory/40')}>
                        {s.label} {now && <span className="ml-2 rounded-full bg-sushi px-2 py-0.5 text-[10px] font-bold uppercase text-white">indi</span>}
                      </p>
                      <p className={cx('text-sm', i > idx ? 'text-ivory/30' : 'text-ivory-400')}>
                        {s.sub}
                        {timeOf(s.key) && i <= idx ? ` · ${hm(timeOf(s.key))}` : ''}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="mt-6 text-xs text-ivory-400">
            {o.status === 'completed' || cancelled ? 'Son vəziyyət.' : 'Səhifə hər 15 saniyədə avtomatik yenilənir.'}
            {updated && ` Son yoxlama: ${updated.toLocaleTimeString('az-AZ')}`}
          </p>
        </section>

        {/* receipt */}
        <section className="rounded-[1.6rem] bg-ivory p-6 font-mono text-[13px] leading-relaxed text-ink shadow-glow print:shadow-none">
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-square.jpg" alt="Sushi Banito" className="mx-auto h-16 w-16 rounded-xl" />
            <p className="mt-2 font-sans text-base font-extrabold tracking-wide">SUSHİ BANİTO</p>
            <p>{o.branch}</p>
            <p>{new Date(o.created_at).toLocaleString('az-AZ')}</p>
            <p className="mt-1 font-sans text-lg font-bold">QƏBZ №{o.order_number}</p>
          </div>
          <div className="my-3 border-t border-dashed border-ink/30" />
          <p>Müştəri: {o.customer_name}</p>
          <p>Ünvan: {o.address}{o.apartment ? `, ${o.apartment}` : ''}</p>
          {o.zone_name && <p>Ərazi: {o.zone_name}</p>}
          <p>Ödəniş: {PAYMENT_LABEL[o.payment] ?? o.payment}</p>
          {o.notes && <p>Qeyd: {o.notes}</p>}
          <div className="my-3 border-t border-dashed border-ink/30" />
          {o.items.map((it, i) => (
            <div key={i} className="flex justify-between gap-3">
              <span>{it.qty} × {it.name}{it.group ? <em className="block text-[11px] not-italic text-ink/60">↳ {it.group}</em> : null}</span>
              <span className="whitespace-nowrap">{Number(it.line_total).toFixed(2)}</span>
            </div>
          ))}
          <div className="my-3 border-t border-dashed border-ink/30" />
          <div className="flex justify-between"><span>Məhsullar</span><span>{money(Number(o.subtotal))}</span></div>
          {Number(o.discount) > 0 && <div className="flex justify-between"><span>Endirim{o.promo_code ? ` (${o.promo_code})` : ''}</span><span>−{money(Number(o.discount))}</span></div>}
          <div className="flex justify-between"><span>Çatdırılma</span><span>{Number(o.delivery_fee) ? money(Number(o.delivery_fee)) : 'Pulsuz'}</span></div>
          <div className="mt-2 flex justify-between font-sans text-lg font-extrabold"><span>YEKUN</span><span>{money(Number(o.total))}</span></div>
          {o.pieces > 0 && <p className="mt-1 text-[11px] text-ink/60">Cəmi parça: {o.pieces}</p>}
          <div className="my-3 border-t border-dashed border-ink/30" />
          <p className="text-center text-[11px]">Təşəkkür edirik! · sushi-banito · +994 51 975 90 38</p>
        </section>
      </div>
      <div className="mt-8 flex gap-3 print:hidden">
        <Link href="/menu" className="btn-ghost">Menyuya qayıt</Link>
      </div>
    </div>
  );
}
