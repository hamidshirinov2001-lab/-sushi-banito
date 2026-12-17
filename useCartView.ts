'use client';
import { useMemo } from 'react';
import { useCart } from '@/store/cart';
import { useCatalog } from '@/store/catalog';
import { computeTotals, describeLines } from './pricing';

export function useCartView() {
  const lines = useCart((s) => s.lines);
  const promo = useCart((s) => s.promo);
  const zoneId = useCart((s) => s.zoneId);
  const byId = useCatalog((s) => s.byId);
  const zones = useCatalog((s) => s.zones);
  const zone = zones.find((z) => z.id === zoneId) ?? null;
  const views = useMemo(() => describeLines(lines, byId), [lines, byId]);
  const totals = useMemo(() => computeTotals(views, zone, promo), [views, zone, promo]);
  return { lines, views, totals, zone, promo };
}
