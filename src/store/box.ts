'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ExtraKey = 'soy' | 'wasabi' | 'ginger' | 'sauce';
interface BoxState {
  items: { productId: string; qty: number }[];
  extras: Record<ExtraKey, boolean>;
}
/** The box being put together: kept on this device until it goes into the cart or is cleared. */
export const useBox = create<BoxState>()(
  persist((): BoxState => ({ items: [], extras: { soy: true, wasabi: true, ginger: true, sauce: false } }), { name: 'banito-box-v1' })
);
