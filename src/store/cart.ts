'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartLine, BoxComponent, PromoCode } from '@/lib/types';

const uid = () => Math.random().toString(36).slice(2, 10);

interface CartState {
  lines: CartLine[];
  promo: PromoCode | null;
  zoneId: string;
  branchId: string;
  addProduct: (productId: string, qty?: number) => void;
  addBox: (components: BoxComponent[], name: string) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setPromo: (p: PromoCode | null) => void;
  setZone: (id: string) => void;
  setBranch: (id: string) => void;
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
          const ex = s.lines.find((l) => l.type === 'product' && l.productId === productId);
          if (ex) return { lines: s.lines.map((l) => (l === ex ? { ...l, qty: Math.min(99, l.qty + qty) } : l)) };
          return { lines: [...s.lines, { key: uid(), type: 'product', productId, qty }] };
        }),
      addBox: (components, name) =>
        set((s) => ({ lines: [...s.lines, { key: uid(), type: 'box', name, components: components.filter((c) => c.qty > 0), qty: 1 }] })),
      setQty: (key, qty) =>
        set((s) => ({ lines: qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(99, qty) } : l)) })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [], promo: null }),
      setPromo: (promo) => set({ promo }),
      setZone: (zoneId) => set({ zoneId }),
      setBranch: (branchId) => set({ branchId }),
    }),
    { name: 'banito-cart-v1' }
  )
);
