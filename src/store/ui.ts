'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartLine } from '@/lib/types';
import { track } from '@/lib/analytics';

export interface PastOrder { token: string | null; number: number | null; at: number; total: number; lines: CartLine[] }

interface UIState {
  cartOpen: boolean;
  quickView: string | null;
  /** the box summary on phones (/builder) */
  boxSheet: boolean;
  toast: { id: number; text: string } | null;
  favorites: string[];
  recent: string[];
  lastOrder: { message: string; url: string; orderNumber: number | null; saved: boolean; trackToken?: string | null; at?: number } | null;
  setCartOpen: (v: boolean) => void;
  openQuickView: (id: string | null) => void;
  notify: (text: string) => void;
  toggleFavorite: (id: string) => void;
  pushRecent: (id: string) => void;
  setLastOrder: (o: UIState['lastOrder']) => void;
  orders: PastOrder[];
  addOrder: (o: PastOrder) => void;
  removeOrder: (at: number) => void;
  analyticsOff: boolean;
  setAnalyticsOff: (v: boolean) => void;
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      cartOpen: false,
      quickView: null,
      boxSheet: false,
      toast: null,
      favorites: [],
      recent: [],
      lastOrder: null,
      setCartOpen: (cartOpen) => set(cartOpen ? { cartOpen, quickView: null, boxSheet: false } : { cartOpen }),
      openQuickView: (id) =>
        set((s) => (id && track('product_view', id), { quickView: id, recent: id ? [id, ...s.recent.filter((r) => r !== id)].slice(0, 8) : s.recent })),
      notify: (text) => set({ toast: { id: Date.now(), text } }),
      toggleFavorite: (id) => set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id] })),
      pushRecent: (id) => set((s) => ({ recent: [id, ...s.recent.filter((r) => r !== id)].slice(0, 8) })),
      setLastOrder: (lastOrder) => set({ lastOrder }),
      orders: [],
      addOrder: (o) => set((s) => ({ orders: [o, ...s.orders].slice(0, 20) })),
      removeOrder: (at) => set((s) => ({ orders: s.orders.filter((o) => o.at !== at) })),
      analyticsOff: false,
      setAnalyticsOff: (analyticsOff) => set({ analyticsOff }),
    }),
    { name: 'banito-ui-v1', partialize: (s) => ({ favorites: s.favorites, recent: s.recent, lastOrder: s.lastOrder, orders: s.orders, analyticsOff: s.analyticsOff }) }
  )
);
