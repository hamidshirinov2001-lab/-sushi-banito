'use client';
import { useCart } from './cart';
import { useUI } from './ui';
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
  /** Picks up changes made in the admin panel (or sent by the management program) while the page is open. */
  refresh: (minAgeMs?: number) => Promise<void>;
}

const index = (ps: Product[]) => Object.fromEntries(ps.map((p) => [p.id, p]));
const visible = (ps: Product[]) => ps.filter((p) => p.active).sort((a, b) => a.sort - b.sort);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
interface Raw {
  p: Row[];
  z: Row[];
  b: Row[];
}
/** The last menu read from the database: used until the fresh one arrives, and when the database cannot be reached. */
const CACHE_KEY = 'banito-catalog-v1';

const stamp = (rows: Row[]) => rows.map((r) => `${r.id}@${r.updated_at}`).sort().join();

let current: Raw | null = null;
let checkedAt = 0;
let running: Promise<void> | null = null;

export const useCatalog = create<CatalogState>((set, get) => {
  const apply = (raw: Raw) => {
    const products = raw.p.map(productFromRow);
    set({
      products: visible(products),
      byId: index(products),
      zones: raw.z.length ? raw.z.map(zoneFromRow) : get().zones,
      branches: raw.b.length ? raw.b.map(branchFromRow) : get().branches,
      source: 'database',
    });
  };

  const sync = async () => {
    // While the page is open only ids and change times of the products are asked; the full rows follow when one differs.
    const [p, z, b] = await Promise.all([
      select<Row>('products', `select=${current ? 'id,updated_at' : '*'}&active=eq.true&order=sort.asc`),
      select<Row>('delivery_zones', 'select=*&active=eq.true&order=sort.asc'),
      select<Row>('branches', 'select=*&order=name.asc'),
    ]);
    if (p.error || z.error || b.error) throw p.error || z.error || b.error;
    let rows: Row[] = p.data ?? [];
    if (current) {
      if (stamp(rows) === stamp(current.p)) rows = current.p;
      else {
        const full = await select<Row>('products', 'select=*&active=eq.true&order=sort.asc');
        if (full.error) throw full.error;
        rows = full.data ?? [];
      }
    }
    checkedAt = Date.now();
    // If the database is still empty, keep the catalogue that is shown.
    if (!rows.length) return;
    const next: Raw = { p: rows, z: z.data ?? [], b: b.data ?? [] };
    if (current && JSON.stringify(next) === JSON.stringify(current)) return;
    current = next;
    apply(next);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    } catch {}
    // drop cart items that are no longer on the menu (e.g. left in the browser from an older menu)
    const dropped = useCart.getState().prune(new Set(rows.map((r) => r.id)), new Set(get().zones.map((x) => x.id)));
    if (dropped) useUI.getState().notify('Menyudan çıxarılan məhsul səbətdən silindi');
  };

  const run = () =>
    (running ??= sync()
      .catch((e) => console.warn('[catalog] keeping the menu already shown:', e))
      .finally(() => {
        running = null;
        set({ loaded: true });
      }));

  return {
    products: visible(defaultProducts),
    byId: index(defaultProducts),
    zones: defaultZones.filter((z) => z.active),
    branches: defaultBranches,
    source: 'local',
    loaded: false,
    load: async () => {
      if (get().loaded || running) return;
      if (!isSupabaseConfigured) return set({ loaded: true });
      try {
        const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as Raw | null;
        if (c?.p?.length && c.z && c.b) apply(c);
      } catch {}
      await run();
    },
    refresh: async (minAgeMs = 0) => {
      if (!isSupabaseConfigured || (checkedAt && Date.now() - checkedAt < minAgeMs)) return;
      await run();
    },
  };
});
