'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIState {
  cartOpen: boolean;
  quickView: string | null;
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
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      cartOpen: false,
      quickView: null,
      toast: null,
      favorites: [],
      recent: [],
      lastOrder: null,
      setCartOpen: (cartOpen) => set({ cartOpen }),
      openQuickView: (id) =>
        set((s) => ({ quickView: id, recent: id ? [id, ...s.recent.filter((r) => r !== id)].slice(0, 8) : s.recent })),
      notify: (text) => set({ toast: { id: Date.now(), text } }),
      toggleFavorite: (id) => set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id] })),
      pushRecent: (id) => set((s) => ({ recent: [id, ...s.recent.filter((r) => r !== id)].slice(0, 8) })),
      setLastOrder: (lastOrder) => set({ lastOrder }),
    }),
    { name: 'banito-ui-v1', partialize: (s) => ({ favorites: s.favorites, recent: s.recent, lastOrder: s.lastOrder }) }
  )
);
