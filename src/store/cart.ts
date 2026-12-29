'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartLine, BoxComponent, PromoCode } from '@/lib/types';
import type { CakeDesign } from '@/lib/cake';
import { track } from '@/lib/analytics';

const uid = () => Math.random().toString(36).slice(2, 10);

interface CartState {
  lines: CartLine[];
  promo: PromoCode | null;
  zoneId: string;
  branchId: string;
  addProduct: (productId: string, qty?: number) => void;
  addBox: (components: BoxComponent[], name: string) => void;
  /** one sushi cake per order: a new one takes the place of the one already in the cart */
  addCake: (design: CakeDesign) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setPromo: (p: PromoCode | null) => void;
  setZone: (id: string) => void;
  setBranch: (id: string) => void;
  prune: (productIds: Set<string>, zoneIds: Set<string>) => number;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      promo: null,
      zoneId: '',
      branchId: '',
      addProduct: (productId, qty = 1) =>
        set((s) => {
          track('add_to_cart', productId);
          const ex = s.lines.find((l) => l.type === 'product' && l.productId === productId);
          if (ex) return { lines: s.lines.map((l) => (l === ex ? ({ ...l, qty: Math.min(99, l.qty + qty) } as CartLine) : l)) };
          return { lines: [...s.lines, { key: uid(), type: 'product', productId, qty }] };
        }),
      addBox: (components, name) =>
        set((s) => (track('add_to_cart', 'box'), { lines: [...s.lines, { key: uid(), type: 'box', name, components: components.filter((c) => c.qty > 0), qty: 1 }] })),
      addCake: (design) =>
        set((s) => (track('add_to_cart', 'cake'), { lines: [...s.lines.filter((l) => l.type !== 'cake'), { key: uid(), type: 'cake', design, qty: 1 }] })),
      setQty: (key, qty) =>
        set((s) => ({ lines: qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key && l.type !== 'cake' ? { ...l, qty: Math.min(99, qty) } : l)) })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [], promo: null }),
      setPromo: (promo) => set({ promo }),
      setZone: (zoneId) => set({ zoneId }),
      setBranch: (branchId) => set({ branchId }),
      prune: (productIds, zoneIds) => {
        let dropped = 0;
        set((s) => {
          const lines = s.lines
            .map((l) => {
              if (l.type === 'product') return productIds.has(l.productId) ? l : null;
              // a cake keeps its other products; checkout then asks the customer to review it
              if (l.type === 'cake') return { ...l, design: { ...l.design, items: l.design.items.filter((c) => productIds.has(c.productId)) } };
              const components = l.components.filter((c) => productIds.has(c.productId));
              return components.length ? { ...l, components } : null;
            })
            .filter((l): l is CartLine => {
              if (!l) dropped++;
              return !!l;
            });
          return { lines, zoneId: s.zoneId && !zoneIds.has(s.zoneId) ? '' : s.zoneId };
        });
        return dropped;
      },
    }),
    { name: 'banito-cart-v1' }
  )
);
