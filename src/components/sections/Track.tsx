'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { isSupabaseConfigured, rpc } from '@/lib/backend';
import { money, cx } from '@/lib/format';
import { PAYMENT_LABEL } from '@/lib/whatsapp';
import { piecesText, piecesUnknown } from '@/lib/pricing';
import { useCatalog } from '@/store/catalog';
import { BackToMenu } from '@/components/ui/BackToMenu';
import { fmtClock, fmtDate, fmtTime } from '@/lib/dates';
import { useUI } from '@/store/ui';
import { siteConfig } from '@/data/site';
import { azDate, CAKE_STATUS, payInfoReady, PAYMENT_STATUS, type CakePayment } from '@/lib/cake';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Tracked {
  order_number: number;
  status: string;
  status_times: Record<string, string>;
  created_at: string;
  cancelled_at?: string | null;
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
  /** sushi cake orders only */
  cake?: { payment_status: CakePayment; confirmed_at?: string | null; paid_at?: string | null; price_note?: string | null; date?: string; time?: string; payment_info?: string | null };
}

const STEPS = [
  { key: 'confirmed', label: 'Filiala göndərildi', sub: 'Qəbz filialın mətbəxinə çatdı', icon: '🧾', match: ['confirmed'] },
  { key: 'preparing', label: 'Hazırlanır', sub: 'Aşpazlar sifarişinizi hazırlayır', icon: '🔪', match: ['preparing'] },
  { key: 'ready', label: 'Hazırdır', sub: 'Qablaşdırılıb, kuryer gözlənilir', icon: '🍱', match: ['ready'] },
  { key: 'on_the_way', label: 'Kuryerdə', sub: 'Sifariş yoldadır', icon: '🛵', match: ['on_the_way'] },
  { key: 'completed', label: 'Çatdırıldı', sub: 'Nuş olsun!', icon: '✓', match: ['completed'] },
];

/** The receipt the customer sends to the work WhatsApp: the message itself proves the phone number is real. */
function receiptText(o: Tracked) {
  const L = [`Salam! Saytdan sifariş verdim — №${o.order_number}`, ''];
  if (o.customer_name) L.push(`Ad: ${o.customer_name}`);
  L.push(`Ünvan: ${o.address}${o.apartment ? `, ${o.apartment}` : ''}${o.zone_name ? ` (${o.zone_name})` : ''}`);
  if (o.branch) L.push(`Filial: ${o.branch}`);
  L.push('');
  for (const it of o.items ?? []) L.push(`${it.qty} × ${it.name}${it.group ? ` (${it.group})` : ''} — ${Number(it.line_total).toFixed(2)} ₼`);
  L.push('');
  if (Number(o.discount) > 0) L.push(`Endirim${o.promo_code ? ` (${o.promo_code})` : ''}: −${Number(o.discount).toFixed(2)} ₼`);
  L.push(`Çatdırılma: ${Number(o.delivery_fee) ? `${Number(o.delivery_fee).toFixed(2)} ₼` : 'pulsuz'}`);
  L.push(o.cake ? `${o.cake.confirmed_at ? 'YEKUN' : 'Təxmini məbləğ'}: ${Number(o.total).toFixed(2)} ₼` : `YEKUN: ${Number(o.total).toFixed(2)} ₼ · ${PAYMENT_LABEL[o.payment] ?? o.payment}`);
  if (o.notes) L.push(`Qeyd: ${o.notes}`);
  return L.join('\n');
}
const waHref = (o: Tracked) => `https://wa.me/${siteConfig.phone.replace(/\D/g, '')}?text=${encodeURIComponent(receiptText(o))}`;

const CAKE_STEPS = [
  { key: 'new', label: 'Sorğu göndərildi' },
  { key: 'confirmed', label: 'Operator təsdiqi' },
  { key: 'paid', label: 'Ödəniş' },
  { key: 'preparing', label: 'Hazırlanma' },
  { key: 'ready', label: 'Hazırdır' },
  { key: 'on_the_way', label: 'Kuryerdə' },
  { key: 'completed', label: 'Çatdırıldı' },
];

/** A cake is requested, confirmed by the operator, paid, then made; the order and the payment each have their own status. */
function CakeProgress({ o }: { o: Tracked }) {
  const [copied, setCopied] = useState(false);
  const c = o.cake!;
  const pay = c.payment_status;
  // confirmed, but the operator has not written complete payment details yet: nobody is asked to pay
  const noInfo = pay === 'awaiting' && o.status === 'confirmed' && !payInfoReady(c.payment_info);
  const payLabel = noInfo ? 'Ödəniş məlumatı hazırlanır' : (PAYMENT_STATUS[pay]?.label ?? pay);
  // index of the step that is going on now
  const now = o.status === 'new' ? 1 : o.status === 'confirmed' ? 2 : CAKE_STEPS.findIndex((s) => s.key === o.status);
  const day = c.date ? `${azDate(c.date)}${c.time ? `, saat ${c.time}` : ''}` : '';
  const at = (k: string) => (k === 'paid' ? c.paid_at : k === 'confirmed' ? c.confirmed_at : k === 'preparing' ? null : o.status_times?.[k]);
  const sub: Record<string, string> = {
    new: '', confirmed: o.status === 'new' ? 'Operator sizinlə əlaqə saxlayacaq' : `${day}${o.branch ? `, ${o.branch.replace('Sushi Banito – ', '')}` : ''}`,
    paid: payLabel, preparing: now >= 3 ? `Tort ${day} üçün hazırlanır` : 'Ödəniş təsdiqlənəndən sonra başlayır', ready: '', on_the_way: '', completed: '',
  };
  const text = `Salam! №${o.order_number} sushi tort sifarişinin ödəniş qəbzini göndərirəm. Məbləğ: ${Number(o.total).toFixed(2)} AZN.`;
  return (
    <div>
      <dl className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-ivory/10 p-4"><dt className="text-xs text-ivory-400">Sifariş</dt><dd className="mt-0.5 font-semibold">{CAKE_STATUS[o.status] ?? o.status}</dd></div>
        <div className="rounded-2xl border border-ivory/10 p-4"><dt className="text-xs text-ivory-400">Ödəniş</dt><dd className="mt-0.5 font-semibold">{payLabel}</dd></div>
      </dl>
      {o.status === 'new' && (
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold">Sorğunuz operatora çatdı</h2>
          <p className="mt-2 text-ivory-200">Operator sizinlə əlaqə saxlayıb detalları, tarixi, filialı və yekun qiyməti dəqiqləşdirəcək. Bundan əvvəl heç nə ödəməyin. İstədiyiniz vaxt: {day}.</p>
          <a href={waHref(o)} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-4 min-h-[44px] !whitespace-normal">Operatora WhatsApp-da yaz</a>
        </div>
      )}
      {o.status === 'confirmed' && pay === 'awaiting' && (
        <div className="mb-6 rounded-2xl border border-sushi bg-sushi/10 p-5">
          <h2 className="font-display text-2xl font-bold">{noInfo ? 'Yekun məbləğ' : 'Ödəniş'}: {money(Number(o.total))}</h2>
          <p className="mt-1 text-sm text-ivory-200">Operator sifarişi təsdiqlədi: {day}. Ödəniş təsdiqlənəndən sonra tort hazırlanmağa başlayır.</p>
          {!noInfo ? (
            <>
              <p className="mt-4 select-all whitespace-pre-line break-words rounded-xl bg-ink-900/60 p-4 font-medium" data-testid="pay-info">{c.payment_info}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-ghost min-h-[44px]" onClick={() => navigator.clipboard?.writeText(c.payment_info!).then(() => setCopied(true), () => {})}>{copied ? '✓ Kopyalandı' : 'Məlumatı kopyala'}</button>
                <a className="btn min-h-[44px] !whitespace-normal bg-[#25D366] font-bold text-[#141516] hover:bg-[#2ee077]" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${siteConfig.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`}>Ödəniş qəbzini göndər</a>
              </div>
            </>
          ) : (
            // never half an instruction: without complete details nobody is asked to pay
            <div className="mt-4" data-testid="pay-missing">
              <p className="font-medium">Ödəniş məlumatı hələ yazılmayıb. Operator onu sizə göndərəcək, ondan əvvəl heç nə ödəməyin.</p>
              <a className="btn-ghost mt-3 min-h-[44px] !whitespace-normal" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${siteConfig.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Salam! №${o.order_number} sushi tort sifarişim üçün ödəniş məlumatını göndərin, zəhmət olmasa.`)}`}>Operatordan soruş</a>
            </div>
          )}
        </div>
      )}
      {c.price_note && o.status !== 'new' && <p className="mb-6 text-sm text-ivory-200"><span className="text-ivory-400">Qiymət düzəlişinin səbəbi:</span> {c.price_note}</p>}
      <ol className="space-y-1">
        {CAKE_STEPS.map((s, i) => {
          const done = i < now || o.status === 'completed', cur = i === now && !done, t = at(s.key);
          return (
            <li key={s.key} aria-current={cur ? 'step' : undefined} className="relative flex gap-4 pb-4 last:pb-0">
              {i < CAKE_STEPS.length - 1 && <span aria-hidden className={cx('absolute left-[17px] top-9 h-[calc(100%-36px)] w-0.5', done ? 'bg-sushi' : 'bg-ivory/10')} />}
              <span aria-hidden className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold', done ? 'bg-sushi text-ink' : cur ? 'bg-sushi/20 ring-2 ring-sushi' : 'bg-ink-700 text-ivory-400')}>{done ? '✓' : i + 1}</span>
              <div className="min-w-0 pt-1">
                <p className={cx('font-semibold', !done && !cur && 'text-ivory-400')}>{s.label}{cur && <span className="ml-2 rounded-full bg-sushi px-2 py-0.5 text-[11px] font-bold text-ink">indi</span>}</p>
                {(sub[s.key] || (done && t)) && <p className="text-sm text-ivory-400">{[sub[s.key], done && t ? fmtDate(t) : ''].filter(Boolean).join(' · ')}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function CancelledNotice({ number, pay }: { number?: number | null; pay?: CakePayment }) {
  return (
    <div className="container-x pb-24 pt-28 md:pt-36">
      <div role="alert" className="card mx-auto max-w-xl p-8 text-center md:p-10">
        <p className="text-4xl" aria-hidden>✕</p>
        <h1 className="mt-3 font-display text-3xl font-bold md:text-4xl">Sifariş ləğv edildi</h1>
        <p className="mt-3 text-ivory-200">
          {number ? `№${number} sifarişiniz` : 'Bu sifariş'} operator tərəfindən ləğv edilib. Sual yaranarsa, bizə zəng edin.
        </p>
        {(pay === 'paid' || pay === 'refunded') && <p className="mt-3 font-semibold">{pay === 'paid' ? 'Ödənişinizin qaytarılması üçün operator sizinlə əlaqə saxlayacaq.' : 'Ödədiyiniz məbləğ qaytarılıb.'}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={`tel:${siteConfig.phone}`} className="btn-ghost">📞 {siteConfig.phoneDisplay}</a>
          <BackToMenu className="btn-primary">Menyuya qayıt</BackToMenu>
          <Link href="/" className="btn-ghost">Ana səhifə</Link>
        </div>
      </div>
    </div>
  );
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const hm = (s?: string) => (s ? fmtTime(s) : '');

function Lookup() {
  const router = useRouter();
  const [no, setNo] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) return;
    setBusy(true);
    setErr(null);
    const { data, error } = await rpc<string>('track_lookup', { p_number: Number(no.replace(/\D/g, '')), p_phone: phone });
    setBusy(false);
    if (data) router.replace(`/track?t=${data}`);
    else if (error?.message.includes('rate_limited')) setErr('Çox cəhd oldu. Bir neçə dəqiqə sonra yenidən yoxlayın.');
    else if (error) setErr('Bağlantı xətası. İnterneti yoxlayıb yenidən cəhd edin.');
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
      {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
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
  const [stale, setStale] = useState(false);
  const last = useUI((s) => s.lastOrder);
  const products = useCatalog((s) => s.products);
  const uncounted = Boolean(o?.items?.some((i) => products.some((p) => p.name === i.name && piecesUnknown(p))));
  const mine = useUI((s) => s.orders.find((x) => x.token === token) ?? null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !token) return setState('missing');
    // a link cut short in a chat is not a connection problem
    if (!UUID.test(token)) return setState('missing');
    const { data, error } = await rpc<Tracked>('track_order', { p_token: token });
    if (error) {
      // what is on the screen stays there
      setStale(true);
      return setState((s) => (s === 'ok' ? s : 'error'));
    }
    if (!data) return setState('missing');
    setStale(false);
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

  // arriving from checkout (scrolled down at the confirm button): start at the top, where the WhatsApp step is
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [token, state]);

  // live updates every 15 s until the order is finished
  useEffect(() => {
    if (o ? o.status === 'completed' || (o.status === 'cancelled' && o.cake?.payment_status !== 'paid') : state !== 'error') return;
    const id = setInterval(load, 15000);
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [o, load, state]);

  // an order from this device that no longer exists was deleted by the operator: same message as a cancellation
  if (token && state === 'missing' && mine) return <CancelledNotice number={mine.number} />;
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
        <div className="mt-8 flex flex-wrap gap-3">
          <BackToMenu className="btn-ghost">← Menyuya qayıt</BackToMenu>
          <Link href="/" className="btn-ghost">Ana səhifə</Link>
        </div>
      </div>
    );
  if (state === 'error' && !o)
    return (
      <div className="container-x pb-24 pt-28 md:pt-36">
        <div role="alert" className="card mx-auto max-w-xl p-8 text-center md:p-10">
          <h1 className="font-display text-3xl font-bold">Bağlantı yoxdur</h1>
          <p className="mt-3 text-ivory-200">Sifarişin vəziyyətini yükləmək olmadı. İnternet qayıdanda səhifə özü yenilənəcək.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={load} className="btn-primary min-h-[48px]">Yenidən yoxla</button>
            <a href={`tel:${siteConfig.phone}`} className="btn-ghost min-h-[48px]">{siteConfig.phoneDisplay}</a>
          </div>
        </div>
      </div>
    );
  if (!o) return <div className="container-x pt-32" role="status" aria-label="Sifariş yüklənir"><div className="shimmer h-96 rounded-3xl" /></div>;

  if (o.status === 'cancelled') return <CancelledNotice number={o.order_number} pay={o.cake?.payment_status} />;
  const waiting = o.status === 'new';
  const idx = STEPS.findIndex((s) => s.match.includes(o.status));
  const timeOf = (k: string) => o.status_times?.[k];

  return (
    <div className="container-x pb-24 pt-28 md:pt-36 print:p-0">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <p className="eyebrow mb-3">Sifariş izləmə</p>
          <h1 className="h-display text-4xl md:text-6xl">Sifariş №{o.order_number}</h1>
          <p className="mt-2 text-sm text-ivory-400">
            {o.customer_name && `${o.customer_name}, `}
            {o.cake ? `sushi tort sorğusu göndərilib ${fmtDate(o.created_at)}` : waiting ? `göndərilib ${hm(o.created_at)} · operator təsdiqi gözlənilir` : `qəbul edilib ${hm(timeOf('confirmed') || o.created_at)} · ${o.branch}`}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="btn-ghost">🖨 Qəbzi çap et</button>
          {o.branch_phone && <a href={`tel:${o.branch_phone.replace(/\s/g, '')}`} className="btn-ghost">📞 Filiala zəng</a>}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[1fr_420px]">
        {/* timeline */}
        <section className="card p-6 md:p-8 print:hidden">
          {o.cake ? <CakeProgress o={o} /> : waiting ? (
            <div>
              <p className="eyebrow mb-2">Son addım</p>
              <h2 className="font-display text-2xl font-bold md:text-3xl">Qəbzi WhatsApp ilə bizə göndərin</h2>
              <p className="mt-3 text-ivory-200">
                Sifarişiniz operatora çatdı. Aşağıdakı düyməni basın — qəbz mətni hazır yazılıb, WhatsApp-da yalnız “Göndər”i basın. Operator
                mesajınızı alıb nömrə və ünvanı yoxladıqdan sonra sifarişi filiala göndərəcək; mərhələlər burada görünəcək.
              </p>
              <a href={waHref(o)} target="_blank" rel="noopener noreferrer" className="btn mt-6 w-full !whitespace-normal bg-[#25D366] !px-4 !py-4 text-base font-bold text-[#141516] hover:bg-[#2ee077]">
                WhatsApp ilə qəbzi göndər →
              </a>
              <ol className="mt-6 space-y-2 text-sm text-ivory-400">
                <li>✓ Sifariş qeydə alındı · {hm(o.created_at)}</li>
                <li>… Operator WhatsApp mesajınızı gözləyir</li>
                <li className="text-ivory/30">Filiala göndəriləcək, sonra hazırlanma və çatdırılma</li>
              </ol>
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
                      className={cx('relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full text-xl', done ? 'bg-sushi text-ink' : now ? 'bg-sushi/20 ring-2 ring-sushi' : 'bg-ink-700 text-ivory/40')}
                    >
                      {done && s.key !== 'completed' ? '✓' : s.icon}
                    </motion.span>
                    <div className="pt-1.5">
                      <p className={cx('font-semibold', i > idx && 'text-ivory/40')}>
                        {s.label} {now && <span className="ml-2 rounded-full bg-sushi px-2 py-0.5 text-[10px] font-bold uppercase text-ink">indi</span>}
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
            {o.status === 'completed' ? 'Son vəziyyət.' : 'Səhifə hər 15 saniyədə avtomatik yenilənir.'}
            {updated && ` Son yoxlama: ${fmtClock(updated)}`}
            {stale && <span role="status" className="mt-2 block font-medium text-sushi">İnternet bağlantısı kəsilib. Göstərilən vəziyyət son yoxlamadandır.</span>}
          </p>
        </section>

        {/* receipt */}
        <section className="rounded-[1.6rem] bg-ivory p-6 font-mono text-[13px] leading-relaxed text-ink shadow-glow print:shadow-none">
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-square.jpg" alt="Sushi Banito" className="mx-auto h-16 w-16 rounded-xl" />
            <p className="mt-2 font-sans text-base font-extrabold tracking-wide">SUSHİ BANİTO</p>
            <p>{o.branch}</p>
            <p>{fmtDate(o.created_at)}</p>
            <p className="mt-1 font-sans text-lg font-bold">QƏBZ №{o.order_number}</p>
          </div>
          <div className="my-3 border-t border-dashed border-ink/30" />
          <p>Müştəri: {o.customer_name}</p>
          <p>Ünvan: {o.address}{o.apartment ? `, ${o.apartment}` : ''}</p>
          {o.zone_name && <p>Ərazi: {o.zone_name}</p>}
          <p>Ödəniş: {o.cake ? PAYMENT_STATUS[o.cake.payment_status]?.label : PAYMENT_LABEL[o.payment] ?? o.payment}</p>
          {o.cake?.date && <p>{o.cake.confirmed_at ? 'Tarix' : 'İstənilən tarix'}: {azDate(o.cake.date)}{o.cake.time ? `, ${o.cake.time}` : ''}</p>}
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
          <div className="mt-2 flex justify-between font-sans text-lg font-extrabold"><span>{o.cake && !o.cake.confirmed_at ? 'TƏXMİNİ' : 'YEKUN'}</span><span>{money(Number(o.total))}</span></div>
          {o.pieces > 0 && <p className="mt-1 text-[11px] text-ink/60">Cəmi parça: {piecesText(o.pieces, uncounted)}</p>}
          <div className="my-3 border-t border-dashed border-ink/30" />
          <p className="text-center text-[11px]">Təşəkkür edirik! · sushi-banito · +994 51 975 90 38</p>
        </section>
      </div>
      <div className="mt-8 flex flex-wrap gap-3 print:hidden">
        <BackToMenu className="btn-ghost">← Menyuya qayıt</BackToMenu>
        <Link href="/" className="btn-ghost">Ana səhifə</Link>
      </div>
    </div>
  );
}
