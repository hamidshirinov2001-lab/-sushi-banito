'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/store/cart';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { track } from '@/lib/analytics';
import { useCartView } from '@/lib/useCartView';
import { useT } from '@/i18n';
import { money, normalizePhone, cx } from '@/lib/format';
import { BackToMenu } from '@/components/ui/BackToMenu';
import { flattenForOrder, piecesText } from '@/lib/pricing';
import { CAKE_ERRORS, cakePayload, cakeProblem, newRef } from '@/lib/cake';
import { useCake } from '@/store/cake';
import { buildOrderMessage, whatsappUrl, PAYMENT_LABEL } from '@/lib/whatsapp';
import { isSupabaseConfigured, rpc } from '@/lib/backend';
import { siteConfig } from '@/data/site';
import { branchStatus, closedNote, hoursLabel, useNow } from '@/lib/hours';
import { EmptyBox } from '@/components/ui/bits';
import { PromoInput } from '@/components/ui/PromoInput';
import { Row } from '@/components/ui/CartDrawer';
import type { CheckoutForm, PaymentMethod } from '@/lib/types';

/** A version 4 UUID for the order's idempotency key. The database only accepts a real UUID, so browsers without
 * crypto.randomUUID (older iPhones) get one built from crypto.getRandomValues instead of an ad-hoc string. */
function newOrderRef(): string {
  const c: Crypto | undefined = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const FORM_KEY = 'banito-checkout-form';
/** what is typed so far, for this tab only: going back to the cart or refreshing does not empty the form */
const DRAFT_KEY = 'banito-checkout-draft';

const PENDING_KEY = 'banito-pending-order';

/** What the customer is about to pay for: unit prices of everything in the cart and the delivery fee. */
const priceSignature = () => {
  const { byId, zones } = useCatalog.getState();
  const { lines, zoneId } = useCart.getState();
  const items = flattenForOrder(lines).map((i) => [i, byId[i.product_id]?.price, byId[i.product_id]?.promoPrice ?? null]);
  const cake = lines.find((l) => l.type === 'cake');
  const cfg = useCake.getState().config;
  const cakePrices = cake?.type === 'cake' ? [cake.design.items.map((i) => [i, byId[i.productId]?.price, byId[i.productId]?.promoPrice ?? null]), cake.design.decorations.map((id) => cfg?.decorations.find((x) => x.id === id && x.on)?.price ?? null), cfg?.fee] : null;
  return JSON.stringify([items, cakePrices, zones.find((z) => z.id === zoneId)?.fee]);
};

export function Checkout() {
  const t = useT();
  const router = useRouter();
  const { views, totals, zone, lines, promo } = useCartView();
  const zones = useCatalog((s) => s.zones);
  const branches = useCatalog((s) => s.branches);
  const catalogLoaded = useCatalog((s) => s.loaded);
  const now = useNow();
  const { zoneId, setZone, branchId, setBranch, clear } = useCart();
  const setLastOrder = useUI((s) => s.setLastOrder);
  const addOrder = useUI((s) => s.addOrder);
  useEffect(() => {
    track('checkout_start');
    useCake.getState().load();
  }, []);
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  // one idempotency key per checkout attempt: a double tap or a retry after a network error never creates a second order
  const clientRef = useRef<string>('');
  // synchronous guard: two quick taps can arrive before the `busy` state re-renders the button as disabled
  const sending = useRef(false);
  const lastSig = useRef('');
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutForm, string>>>({});
  const [form, setForm] = useState<CheckoutForm>({ name: '', phone: '', address: '', apartment: '', zoneId: '', branchId: '', notes: '', payment: 'cash' });

  useEffect(() => {
    setMounted(true);
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
      const saved = draft ?? JSON.parse(localStorage.getItem(FORM_KEY) || 'null');
      if (saved) setForm((f) => ({ ...f, name: saved.name ?? '', phone: saved.phone ?? '', address: saved.address ?? '', apartment: saved.apartment ?? '', notes: draft?.notes ?? '', payment: draft?.payment in PAYMENT_LABEL ? draft.payment : f.payment }));
    } catch {}
  }, []);
  const keep = (f: CheckoutForm) => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(f));
    } catch {}
    return f;
  };
  useEffect(() => {
    // Suggest a branch only when nothing is stored. The first render after a refresh still shows the static page's empty
    // value, so the store itself is asked; otherwise the customer's own choice would be overwritten.
    if (catalogLoaded && !useCart.getState().branchId) {
      const first = branches.find((b) => b.available);
      if (first) setBranch(first.id);
    }
  }, [branchId, branches, catalogLoaded, setBranch]);

  // real-time validation: a field is checked when the visitor leaves it, and re-checked while they fix it
  const check = (k: 'name' | 'phone' | 'address', v: string) =>
    k === 'name' ? (v.trim().length < 2 ? t.checkout.required : undefined)
    : k === 'phone' ? (normalizePhone(v) ? undefined : t.checkout.phoneBad)
    : v.trim().length < 4 ? t.checkout.required : undefined;
  const blur = (k: 'name' | 'phone' | 'address') => () => setErrors((er) => ({ ...er, [k]: check(k, form[k]) }));
  const set = (k: keyof CheckoutForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const v = e.target.value;
    if ((k === 'name' || k === 'phone' || k === 'address') && errors[k]) setErrors((er) => ({ ...er, [k]: check(k, v) }));
    setForm((f) => keep({ ...f, [k]: v }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const branch = branches.find((b) => b.id === branchId) ?? null;
  // the stored choice is never swapped for another branch: the customer is told and picks again
  const branchProblem = (at: Date | null): string | undefined => {
    if (!branchId || !catalogLoaded) return undefined;
    if (!branch) return 'Seçdiyiniz filial artıq mövcud deyil — başqa filial seçin.';
    const name = branch.name.replace('Sushi Banito – ', '');
    const s = branchStatus(branch, at);
    if (s === 'off') return `${name} filialı hazırda sifariş qəbul etmir — digər filialı seçin.`;
    if (s === 'closed') return `${name} filialı: ${closedNote(branch)}. Açılandan sonra sifariş verin və ya digər filialı seçin.`;
    return undefined;
  };
  const belowMin = siteConfig.minOrder > 0 && totals.subtotal < siteConfig.minOrder;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const er: typeof errors = {};
    if (form.name.trim().length < 2) er.name = t.checkout.required;
    const phone = normalizePhone(form.phone);
    if (!phone) er.phone = t.checkout.phoneBad;
    if (form.address.trim().length < 4) er.address = t.checkout.required;
    if (!zoneId) er.zoneId = t.checkout.required;
    if (!branchId) er.branchId = t.checkout.required;
    const closed = branchProblem(new Date());
    const cake = lines.find((l) => l.type === 'cake');
    const cakeStop = cake?.type === 'cake' ? cakeProblem(cake.design, useCatalog.getState().byId, useCake.getState().config) : null;
    setErrors(er);
    if (cakeStop) {
      setError(`Sushi tortu: ${cakeStop.text}`);
      return;
    }
    if (closed) setError(closed);
    if (closed || Object.keys(er).length || !phone) {
      const first = (['name', 'phone', 'address', 'zoneId'] as const).find((k) => er[k]);
      if (first) document.getElementById(first === 'zoneId' ? 'zone' : first)?.focus();
      return;
    }
    if (busy || sending.current) return;
    sending.current = true;
    if (isSupabaseConfigured) {
      // the total on screen must be the one that is charged: if a price was changed meanwhile, show it and ask again
      const seen = priceSignature();
      setBusy(true);
      await Promise.race([Promise.all([useCatalog.getState().refresh(), cake ? useCake.getState().load(true) : null]), new Promise((r) => setTimeout(r, 4000))]);
      if (priceSignature() !== seen) {
        setBusy(false);
        sending.current = false;
        setError('Menyuda qiymət və ya məhsul yeniləndi. Yeni məbləği yoxlayıb sifarişi yenidən təsdiqləyin.');
        return;
      }
    }
    // idempotency key: the same order (same items, zone, branch, phone, address) keeps the same key for 30 minutes,
    // also after leaving and re-opening checkout, so a retry after a lost connection can never create a second order
    const sig = JSON.stringify({ i: flattenForOrder(lines), c: cake?.type === 'cake' ? cake.design : undefined, zoneId, branchId, phone, a: form.address.trim() });
    let ref = '';
    try {
      const p = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null');
      if (p && p.sig === sig && Date.now() - p.at < 30 * 60_000) ref = p.ref;
    } catch {}
    if (!ref) ref = clientRef.current && lastSig.current === sig ? clientRef.current : newOrderRef();
    clientRef.current = ref;
    lastSig.current = sig;
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ref, sig, at: Date.now() }));
    } catch {}

    // a cake is paid for only after the operator has confirmed it, so no payment method is asked here
    const payment: PaymentMethod = cake ? 'online' : form.payment;
    const sb = isSupabaseConfigured;
    // without a database the order goes by WhatsApp: open the window synchronously (avoids popup blockers)
    const win = sb ? null : window.open('', '_blank');
    setBusy(true);
    let orderNumber: number | null = null;
    let saved = false;
    let finalTotals = totals;
    let trackToken: string | null = null;
    if (sb) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error: rpcError } = await rpc<any>('place_order', {
        payload: {
          name: form.name.trim(),
          phone,
          address: form.address.trim(),
          apartment: form.apartment.trim(),
          zone_id: zoneId,
          branch_id: branchId,
          notes: form.notes.trim(),
          promo_code: promo?.code ?? null,
          items: flattenForOrder(lines),
          ...(cake?.type === 'cake' ? { cake: cakePayload(cake.design) } : {}),
          payment,
          channel: 'site',
          client_ref: clientRef.current,
        },
      });
      if (rpcError) {
        setBusy(false);
        sending.current = false;
        const code = String(rpcError.message || '');
        const cakeCode = code.split(':')[0];
        if (CAKE_ERRORS[cakeCode]) {
          // a design that was already ordered gets a new id only when the customer deliberately sends it again
          if (cakeCode === 'cake_duplicate') useCart.setState((s) => ({ lines: s.lines.map((l) => (l.type === 'cake' ? { ...l, design: { ...l.design, ref: newRef() } } : l)) }));
          setError(cakeCode === 'cake_duplicate' ? 'Bu tort artıq sifariş edilib: “Sifarişlərim” bölməsinə baxın. Eynisindən daha birini istəyirsinizsə, düyməni yenidən basın.' : CAKE_ERRORS[cakeCode]);
          return;
        }
        if (code.startsWith('invalid_product')) {
          const bad = code.split(':')[1] || '';
          const { lines: cur, remove } = useCart.getState();
          for (const l of cur) if (l.type === 'product' ? l.productId === bad : l.type === 'box' && l.components.some((c) => c.productId === bad)) remove(l.key);
          setError('Səbətdəki bir məhsul artıq menyuda yoxdur və səbətdən çıxarıldı. Səbəti yoxlayıb sifarişi yenidən göndərin.');
          return;
        }
        const msg: Record<string, string> = {
          invalid_zone: 'Seçdiyiniz çatdırılma zonası aktiv deyil — başqa zona seçin.',
          invalid_branch: 'Seçdiyiniz filial hazırda sifariş qəbul etmir — digər filialı seçin.',
          branch_closed: 'Seçdiyiniz filial hazırda bağlıdır — iş saatlarında sifariş verin və ya digər filialı seçin.',
          promo_not_eligible: 'Bu promo kod yalnız ilk sifariş üçündür, bu nömrə ilə əvvəllər sifariş verilib. Kod götürüldü — yeni məbləğə baxıb sifarişi yenidən təsdiqləyin.',
          invalid_phone: 'Telefon nömrəsini yoxlayın.',
          invalid_name: 'Adınızı yazın.',
          invalid_address: 'Ünvanı yazın.',
          empty_order: 'Səbət boşdur.',
          rate_limited: 'Qısa müddətdə çox sifariş cəhdi oldu. Bir neçə dəqiqə sonra yenidən yoxlayın və ya bizə zəng edin.',
        };
        // network failure: the same key is reused on retry, so the server returns the order if it was already created
        if (rpcError.network || /fetch|network|Failed to|Load failed/i.test(code)) {
          setError(`Bağlantı xətası — internetinizi yoxlayıb yenidən basın (sifariş təkrarlanmayacaq) və ya zəng edin: ${siteConfig.phoneDisplay}`);
          return;
        }
        if (code === 'promo_not_eligible') useCart.getState().setPromo(null);
        setError(msg[code] ?? `Sifariş qeydə alınmadı. Yenidən cəhd edin və ya bizə zəng edin: ${siteConfig.phoneDisplay}`);
        console.warn('[order]', code);
        return;
      }
      orderNumber = data.order_number;
      trackToken = data.track_token;
      saved = true;
      finalTotals = { ...totals, subtotal: Number(data.subtotal), discount: Number(data.discount), delivery: Number(data.delivery_fee), total: Number(data.total), pieces: data.pieces };
    }

    const message = buildOrderMessage({ form, phone, zone, branch, lines: views, totals: finalTotals, promoCode: promo?.code, orderNumber });
    const url = whatsappUrl(message, branch?.whatsapp || undefined);
    try {
      localStorage.setItem(FORM_KEY, JSON.stringify({ name: form.name, phone: form.phone, address: form.address, apartment: form.apartment }));
    } catch {}
    setLastOrder({ message, url, orderNumber, saved, trackToken, at: Date.now() });
    // order history lives only on this device (no customer accounts): used for "Sifarişlərim" and repeat orders
    addOrder({ token: trackToken, number: orderNumber, at: Date.now(), total: finalTotals.total, lines: JSON.parse(JSON.stringify(lines)) });
    if (saved) track('order_placed');
    clientRef.current = '';
    sending.current = false;
    try {
      sessionStorage.removeItem(PENDING_KEY);
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    clear();
    if (trackToken) {
      // the receipt goes to the operator; the tracking page asks the customer to send it on WhatsApp (proves the number)
      router.push(`/track?t=${trackToken}`);
      return;
    }
    if (win) win.location.href = url;
    router.push('/success');
  };

  if (!mounted) return <div className="container-x pt-32"><div className="shimmer h-96 rounded-3xl" /></div>;
  if (!views.length)
    return (
      <div className="container-x pt-32">
        {/* e.g. the only item was taken off the menu while the order was being sent: say why the cart is now empty */}
        {error && <p role="alert" className="mx-auto mb-6 max-w-md rounded-xl bg-shu/15 p-3 text-center text-sm text-ivory">{error}</p>}
        <EmptyBox title={t.cart.empty} sub={t.cart.emptySub}>
          <Link href="/menu" className="btn-primary mt-6">{t.nav.menu}</Link>
        </EmptyBox>
      </div>
    );

  const hasCake = lines.some((l) => l.type === 'cake');
  const Err = ({ k }: { k: keyof CheckoutForm }) => (errors[k] ? <p id={`err-${k}`} role="alert" className="mt-1 text-xs text-red-300">{errors[k]}</p> : null);
  const aria = (k: keyof CheckoutForm) => ({ 'aria-invalid': Boolean(errors[k]) || undefined, 'aria-describedby': errors[k] ? `err-${k}` : undefined, 'aria-required': true });

  return (
    <div className="container-x pb-32 pt-28 md:pt-36">
      <div className="mb-3 flex flex-wrap gap-x-6">
        <button type="button" onClick={() => useUI.getState().setCartOpen(true)} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-ivory-200 underline-offset-4 hover:text-ivory hover:underline">← Səbətə qayıt</button>
        <BackToMenu>Menyuya qayıt</BackToMenu>
      </div>
      <p className="eyebrow mb-3">Sifariş</p>
      <h1 className="h-display mb-10 text-[clamp(1.4rem,7.4vw,2.25rem)] md:text-6xl">{t.checkout.title}</h1>
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <section className="card grid gap-4 p-6 md:grid-cols-2 md:p-8">
            <div>
              <label className="label" htmlFor="name">{t.checkout.name} *</label>
              <input id="name" className="input" autoComplete="name" enterKeyHint="next" value={form.name} onChange={set('name')} onBlur={blur('name')} {...aria('name')} />
              <Err k="name" />
            </div>
            <div>
              <label className="label" htmlFor="phone">{t.checkout.phone} *</label>
              <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+994 50 000 00 00" enterKeyHint="next" value={form.phone} onChange={set('phone')} onBlur={blur('phone')} {...aria('phone')} />
              <Err k="phone" />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="address">{t.checkout.address} *</label>
              <input id="address" className="input" autoComplete="street-address" placeholder="Küçə, ev" enterKeyHint="next" value={form.address} onChange={set('address')} onBlur={blur('address')} {...aria('address')} />
              <Err k="address" />
            </div>
            <div>
              <label className="label" htmlFor="apt">{t.checkout.apartment}</label>
              <input id="apt" className="input" placeholder="Bina 5, mənzil 12, mərtəbə 3" value={form.apartment} onChange={set('apartment')} />
            </div>
            <div>
              <label className="label" htmlFor="zone">{t.checkout.zone} *</label>
              <select id="zone" className="input" {...aria('zoneId')} value={zoneId} onChange={(e) => { setZone(e.target.value); setErrors((er) => ({ ...er, zoneId: undefined })); }}>
                <option value="">{t.checkout.zonePick}</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>{z.name} — {z.fee === 0 ? t.common.free : money(z.fee)}</option>
                ))}
              </select>
              <Err k="zoneId" />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="notes">{t.checkout.notes}</label>
              <textarea id="notes" rows={3} className="input resize-none" placeholder="Domofon kodu, əlavə istəklər…" value={form.notes} onChange={set('notes')} />
            </div>
          </section>

          {hasCake ? (
          <section className="card p-6 md:p-8" aria-labelledby="cake-flow">
            <h2 id="cake-flow" className="font-display text-xl font-bold">Sushi tort necə sifariş olunur?</h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ivory-200">
              <li>Sorğunuzu göndərirsiniz. İndi heç nə ödəmirsiniz.</li>
              <li>Operator sizinlə əlaqə saxlayıb detalları, tarixi, filialı və yekun qiyməti təsdiqləyir.</li>
              <li>Təsdiqdən sonra ödəniş məlumatını sifarişin izləmə səhifəsində görürsünüz. Ondan əvvəl heç nə ödəməyin.</li>
              <li>Ödəniş təsdiqlənəndən sonra tort hazırlanır.</li>
            </ol>
            {lines.length > 1 && <p className="mt-4 rounded-xl bg-sushi/10 p-3 text-sm">Səbətdəki digər məhsullar da tortla birlikdə, eyni gündə çatdırılacaq. Onları bu gün istəyirsinizsə, ayrıca sifariş verin.</p>}
          </section>
          ) : (
          <section className="card p-6 md:p-8">
            <p className="label">Ödəniş üsulu *</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((k) => (
                <button type="button" key={k} aria-pressed={form.payment === k} onClick={() => setForm((f) => keep({ ...f, payment: k }))} className={cx('rounded-2xl border p-4 text-left transition', form.payment === k ? 'border-sushi bg-sushi/10' : 'border-ivory/10 hover:border-ivory/30')}>
                  <p className="font-medium">{k === 'cash' ? '💵' : k === 'card' ? '💳' : '📲'} {PAYMENT_LABEL[k]}</p>
                  <p className="mt-1 text-xs text-ivory-400">{k === 'cash' ? 'Kuryerə nağd ödəyin' : k === 'card' ? 'Kuryerdə kartla ödəniş' : 'Operator köçürmə məlumatını göndərəcək'}</p>
                </button>
              ))}
            </div>
          </section>
          )}

          <section className="card p-6 md:p-8">
            <p className="label">{t.checkout.branch} *</p>
            <div className="grid gap-3 md:grid-cols-2">
              {branches.map((b) => (
                <button type="button" key={b.id} disabled={!b.available} onClick={() => { setBranch(b.id); setError(null); setErrors((er) => ({ ...er, branchId: undefined })); }} className={cx('rounded-2xl border p-4 text-left transition disabled:opacity-40', branchId === b.id ? 'border-sushi bg-sushi/10' : 'border-ivory/10 hover:border-ivory/30')}>
                  <p className="font-medium">{b.name.replace('Sushi Banito – ', '')}</p>
                  <p className="mt-1 text-xs text-ivory-400">{hoursLabel(b)}</p>
                  {!b.available && <p className="mt-1 text-xs text-red-300">Müvəqqəti bağlıdır</p>}
                  {branchStatus(b, now) === 'closed' && <p className="mt-1 text-xs text-red-300">{closedNote(b)}</p>}
                </button>
              ))}
            </div>
            <Err k="branchId" />
            {branchProblem(now) && <p role="alert" className="mt-3 text-xs text-red-300">{branchProblem(now)}</p>}
          </section>
        </div>

        <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-28">
          <p className="font-display text-2xl">{t.builder.summary}</p>
          <ul className="max-h-80 space-y-2 overflow-y-auto text-sm">
            {views.map((v) => (
              <li key={v.key}>
                <div className="flex justify-between gap-3">
                  <span className="text-ivory-200">{v.title} × {v.qty} {v.pieces > 0 && <span className="text-ivory-400">({v.pieces * v.qty} {t.common.pcs})</span>}</span>
                  <span className="whitespace-nowrap">{money(v.total)}</span>
                </div>
                {v.design && (
                  <div className="mt-1.5 space-y-0.5 border-l-2 border-ivory/10 pl-3 text-xs text-ivory-400">
                    {v.details?.map((d) => <p key={d.name} className="flex justify-between gap-2"><span>{d.name} × {d.qty}</span><span className="whitespace-nowrap">{money(d.price)}</span></p>)}
                    {v.extra?.map((x) => <p key={x.label} className="flex justify-between gap-2"><span className="shrink-0">{x.label}</span><span className="break-words text-right">{x.value}</span></p>)}
                    <Link href="/sushi-cake" onClick={() => useCake.getState().edit(v.key, v.design!)} className="inline-flex min-h-[40px] items-center font-semibold text-sushi underline underline-offset-4">Tortu dəyiş</Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <PromoInput />
          <div className="space-y-1.5 text-sm">
            {totals.pieces > 0 && <Row label={t.builder.totalPieces} value={piecesText(totals.pieces, totals.uncounted)} />}
            <Row label={t.common.subtotal} value={money(totals.subtotal)} />
            {totals.discount > 0 && <Row label={t.common.discount} value={`−${money(totals.discount)}`} accent />}
            <Row label={t.common.delivery} value={zone ? (zone.fee === 0 ? t.common.free : money(zone.fee)) : '—'} />
          </div>
          <div className="hairline" />
          <div className="flex items-baseline justify-between">
            <span>{hasCake ? 'Təxmini məbləğ' : t.common.total}</span>
            <span className="font-display text-4xl text-sushi">{money(totals.total)}</span>
          </div>
          {belowMin && <p className="text-xs text-red-300">Minimum sifariş: {money(siteConfig.minOrder)}</p>}
          {error && <p role="alert" className="rounded-xl bg-shu/15 p-3 text-sm text-ivory">{error}</p>}
          {isSupabaseConfigured ? (
            <>
              <button type="submit" disabled={busy || belowMin} className="btn-primary w-full !py-4 text-base">
                {busy ? t.checkout.sending : hasCake ? 'Sorğunu göndər' : 'Sifarişi təsdiqlə'}
              </button>
              <p className="text-center text-xs text-ivory-400">{hasCake ? 'Yekun qiyməti operator təsdiqləyir. Ondan əvvəl sizdən ödəniş istənilmir.' : 'Təsdiqdən sonra qəbzi bir toxunuşla WhatsApp-a göndərəcəksiniz. Operator nömrə və ünvanı yoxlayıb sifarişi filiala göndərəcək, mərhələləri canlı izləyəcəksiniz.'}</p>
            </>
          ) : (
            <>
              <button type="submit" disabled={busy || belowMin} className="btn w-full bg-[#25D366] !py-4 text-base text-[#141516] hover:bg-[#2ee077]">
                {busy ? t.checkout.sending : t.checkout.submit}
              </button>
              <p className="text-center text-xs text-ivory-400">{t.checkout.noDb}</p>
            </>
          )}
        </aside>
      </form>
    </div>
  );
}
