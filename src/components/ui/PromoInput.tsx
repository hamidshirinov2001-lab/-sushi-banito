'use client';
import { useState } from 'react';
import { useCart } from '@/store/cart';
import { useCartView } from '@/lib/useCartView';
import { useT } from '@/i18n';
import { isSupabaseConfigured, rpc } from '@/lib/backend';
import { defaultPromos } from '@/data/delivery';
import { promoBase, promoDiscount } from '@/lib/pricing';
import type { PromoCode } from '@/lib/types';

/** Validates a promo code against the database (check_promo RPC) or the local config. */
export function PromoInput() {
  const t = useT();
  const { promo, setPromo } = useCart();
  const { views } = useCartView();
  const base = promoBase(views);
  const [code, setCode] = useState(promo?.code ?? '');
  const [state, setState] = useState<'idle' | 'ok' | 'bad' | 'busy'>(promo ? 'ok' : 'idle');

  const apply = async () => {
    const c = code.trim().toUpperCase();
    if (!c) return;
    setState('busy');
    let found: PromoCode | null = null;
    if (isSupabaseConfigured) {
      const { data } = await rpc<{ valid: boolean; type: 'percent' | 'fixed'; value: number; min_order: number; first_order_only?: boolean }>('check_promo', {
        p_code: c,
        p_subtotal: base,
      });
      if (data && data.valid) found = { code: c, type: data.type, value: Number(data.value), minOrder: Number(data.min_order), active: true, expiresAt: null, firstOrderOnly: Boolean(data.first_order_only) };
    } else {
      found = defaultPromos.find((p) => p.code === c && p.active) ?? null;
    }
    if (found && promoDiscount(found, base) > 0) {
      setPromo(found);
      setState('ok');
    } else {
      setPromo(null);
      setState('bad');
    }
  };

  return (
    <div>
      <div className="flex gap-2">
        <input
          className="input !py-3 uppercase"
          placeholder={t.cart.promo}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (state !== 'idle') setState('idle');
          }}
          aria-label={t.cart.promo}
        />
        <button onClick={apply} disabled={state === 'busy'} className="btn-ghost !px-5 !py-3">
          {t.cart.apply}
        </button>
      </div>
      {state === 'ok' && promo && (
        <p className="mt-1.5 text-xs text-emerald-400">
          {t.cart.promoOk}: {promo.code} ({promo.type === 'percent' ? `${promo.value}%` : `${promo.value} AZN`})
          <button className="ml-2 underline" onClick={() => { setPromo(null); setCode(''); setState('idle'); }}>{t.common.remove}</button>
          {promo.firstOrderOnly && <span className="mt-1 block text-ivory-400">Yalnız ilk sifariş üçün — sifariş göndəriləndə yoxlanılır.</span>}
          {views.some((v) => v.fees) && <span className="mt-1 block text-ivory-400">Endirim yalnız məhsullara aiddir, tortun hazırlanma haqqına və bəzəklərə deyil.</span>}
        </p>
      )}
      {state === 'bad' && <p className="mt-1.5 text-xs text-red-300">{t.cart.promoBad}</p>}
    </div>
  );
}
