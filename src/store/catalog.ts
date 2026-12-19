'use client';
import { useCart } from './cart';
import { create } from 'zustand';
import type { Product, DeliveryZone, Branch } from '@/lib/types';
import { defaultProducts } from '@/data/products';
import { defaultZones, defaultBranches } from '@/data/delivery';
import { isSupabaseConfigured, select } from '@/lib/backend';
import { productFromRow, zoneFromRow, branchFromRow } from '@/lib/mappers';

interface CatalogState {
  products: Product[];
  byId: Record<string, Product>;
  zones: DeliveryZone[];
  branches: Branch[];
  source: 'local' | 'database';
  loaded: boolean;
  load: () => Promise<void>;
}

const index = (ps: Product[]) => Object.fromEntries(ps.map((p) => [p.id, p]));
const visible = (ps: Product[]) => ps.filter((p) => p.active).sort((a, b) => a.sort - b.sort);

export const useCatalog = create<CatalogState>((set, get) => ({
  products: visible(defaultProducts),
  byId: index(defaultProducts),
  zones: defaultZones.filter((z) => z.active),
  branches: defaultBranches,
  source: 'local',
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    if (!isSupabaseConfigured) return set({ loaded: true });
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      type Row = any;
      const [p, z, b] = await Promise.all([
        select<Row>('products', 'select=*&active=eq.true&order=sort.asc'),
        select<Row>('delivery_zones', 'select=*&active=eq.true&order=sort.asc'),
        select<Row>('branches', 'select=*&order=name.asc'),
      ]);
      if (p.error || z.error || b.error) throw p.error || z.error || b.error;
      // If the database is still empty, keep the local catalogue.
      if (!p.data?.length) return set({ loaded: true });
      const products = p.data.map(productFromRow);
      set({
        products: visible(products),
        byId: index(products),
        zones: z.data?.length ? z.data.map(zoneFromRow) : get().zones,
        branches: b.data?.length ? b.data.map(branchFromRow) : get().branches,
        source: 'database',
        loaded: true,
      });
      // drop cart items that are no longer on the menu (e.g. left in the browser from an older menu)
      const zs = get().zones;
      useCart.getState().prune(new Set(products.filter((x) => x.active !== false).map((x) => x.id)), new Set(zs.map((x) => x.id)));
    } catch (e) {
      console.warn('[catalog] using local data:', e);
      set({ loaded: true });
    }
  },
}));
