'use client';
import type { CartLine } from '@/lib/types';
import { AnimatedPrice } from './AnimatedPrice';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useUI } from '@/store/ui';
import { useCart } from '@/store/cart';
import { useCatalog } from '@/store/catalog';
import { piecesText } from '@/lib/pricing';
import { useCartView } from '@/lib/useCartView';
import { useT } from '@/i18n';
import { money } from '@/lib/format';
import { ProductImage } from './ProductImage';
import { EmptyBox, Qty } from './bits';
import { BackToMenu } from './BackToMenu';
import { leaveOverlay } from './OverlayHistory';
import { CakePlan } from '@/components/cake/CakePlan';
import { useCake } from '@/store/cake';
import { PromoInput } from './PromoInput';

export function CartDrawer() {
  const t = useT();
  const open = useUI((s) => s.cartOpen);
  const setOpen = useUI((s) => s.setCartOpen);
  const { setQty, remove } = useCart();
  const { views, totals, zone } = useCartView();
  const zones = useCatalog((s) => s.zones);
  const byId = useCatalog((s) => s.byId);
  const setZone = useCart((s) => s.setZone);
  const zoneId = useCart((s) => s.zoneId);
  const pathname = usePathname();
  const onMenu = Boolean(pathname?.startsWith('/menu'));
  const onCheckout = Boolean(pathname?.startsWith('/checkout'));
  // from the menu itself the cart only has to close; from any other page the menu opens where it was left
  const toMenu = (cls: string, label: string) =>
    onMenu ? <button type="button" onClick={() => setOpen(false)} className={cls}>{label}</button> : <BackToMenu className={cls} onLeave={leaveOverlay}>{label}</BackToMenu>;
  const [mounted, setMounted] = useState(false);
  const [undo, setUndo] = useState<{ line: CartLine; title: string } | null>(null);
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);
  const removeWithUndo = (key: string, title: string) => {
    const line = useCart.getState().lines.find((l) => l.key === key);
    remove(key);
    if (line) setUndo({ line, title });
  };
  // Escape closes the drawer (keyboard users)
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, setOpen]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);
  if (!mounted) return null;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside
            role="dialog"
            aria-label={t.cart.title}
            className="fixed bottom-0 right-0 top-0 z-[75] flex w-full max-w-[460px] flex-col surface border-l border-ivory/10 bg-ink-800"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="flex items-center justify-between border-b border-ivory/5 px-6 py-5">
              <div>
                <p className="font-display text-2xl">{t.cart.title}</p>
                <p className="text-xs text-ivory-400">
                  {totals.count} məhsul{totals.pieces > 0 && ` · ${piecesText(totals.pieces, totals.uncounted)}${totals.uncounted ? '' : ` ${t.common.pieces}`}`}
                </p>
              </div>
              <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full border border-ivory/10 hover:border-ivory/40" aria-label={t.common.close}>
                ✕
              </button>
            </div>

                  {undo && (
                    <div role="status" className="mx-6 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-ivory/10 bg-ink-700 px-4 py-2.5 text-sm">
                      <span className="text-ivory-200">{undo.title} çıxarıldı</span>
                      <button
                        className="font-semibold text-sushi"
                        onClick={() => {
                          useCart.setState((st) => ({ lines: [...st.lines, undo.line] }));
                          setUndo(null);
                        }}
                      >
                        Geri qaytar
                      </button>
                    </div>
                  )}
            {views.length === 0 ? (
              <EmptyBox title={t.cart.empty} sub={t.cart.emptySub}>
                <div className="mt-6 flex gap-3">
                  {toMenu('btn-primary', t.nav.menu)}
                  <Link href="/builder" onClick={leaveOverlay} className="btn-ghost">
                    {t.nav.builder}
                  </Link>
                </div>
              </EmptyBox>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
                  <AnimatePresence initial={false}>
                    {views.map((v) => (
                      <motion.div
                        key={v.key}
                        layout
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30, height: 0 }}
                        className="flex gap-4 rounded-2xl border border-ivory/5 bg-ink-700/60 p-3"
                      >
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-900">
                          {v.design ? <CakePlan design={v.design} byId={byId} className="h-full w-full" /> : v.product ? <ProductImage product={v.product} /> : <div className="grid h-full place-items-center font-jp text-3xl text-sushi">箱</div>}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2">
                            <p className="truncate font-medium">{v.title}</p>
                            <button onClick={() => removeWithUndo(v.key, v.title)} aria-label={`${v.title} — səbətdən çıxar`} className="text-xs text-ivory-400 hover:text-shu">
                              {t.common.remove}
                            </button>
                          </div>
                          <p className="text-xs text-ivory-400">
                            {v.pieces > 0 ? `${v.pieces} ${t.common.pcs} · ` : ''}{v.design ? 'hazırlanma daxil' : money(v.unit)}
                          </p>
                          {v.details && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-ivory-400/80">{v.details.map((d) => `${d.name}×${d.qty}`).join(', ')}</p>
                          )}
                          <div className="mt-2 flex items-center justify-between">
                            {v.design ? (
                              <Link href="/sushi-cake" onClick={() => { useCake.getState().edit(v.key, v.design!); leaveOverlay(); }} className="inline-flex min-h-[36px] items-center text-sm font-semibold text-sushi underline underline-offset-4">Bax və dəyiş</Link>
                            ) : (
                              <Qty small value={v.qty} onChange={(q) => setQty(v.key, q)} />
                            )}
                            <span className="font-display text-lg">{money(v.total)}</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
                <div className="space-y-4 border-t border-ivory/5 px-6 py-5">
                  <div>
                    <label className="label" htmlFor="cart-zone">{t.checkout.zone}</label>
                    <select id="cart-zone" className="input !py-3" value={zoneId} onChange={(e) => setZone(e.target.value)}>
                      <option value="">{t.checkout.zonePick}</option>
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} — {z.fee === 0 ? t.common.free : money(z.fee)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <PromoInput />
                  <div className="space-y-1.5 text-sm">
                    <Row label={t.common.subtotal} value={money(totals.subtotal)} />
                    {totals.discount > 0 && <Row label={t.common.discount} value={`−${money(totals.discount)}`} accent />}
                    <Row label={t.common.delivery} value={zone ? (zone.fee === 0 ? t.common.free : money(zone.fee)) : '—'} />
                    <div className="hairline my-2" />
                    <div className="flex items-baseline justify-between">
                      <span className="text-ivory-200">{t.common.total}</span>
                      <AnimatedPrice value={totals.total} className="font-display text-3xl text-sushi" />
                    </div>
                  </div>
                  <div>
                    {onCheckout ? (
                      <button type="button" onClick={() => setOpen(false)} className="btn-primary w-full !py-4 text-base">{t.cart.checkout} →</button>
                    ) : (
                      <Link href="/checkout" onClick={leaveOverlay} className="btn-primary w-full !py-4 text-base">
                        {t.cart.checkout} →
                      </Link>
                    )}
                    {toMenu('mt-1 flex min-h-[44px] w-full items-center justify-center text-sm font-semibold text-ivory-200 hover:text-ivory', '← Menyuya qayıt')}
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

export const Row = ({ label, value, accent }: { label: string; value: string; accent?: boolean }) => (
  <div className="flex justify-between">
    <span className="text-ivory-400">{label}</span>
    <span className={accent ? 'text-emerald-400' : 'text-ivory'}>{value}</span>
  </div>
);
