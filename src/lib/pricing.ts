import type { CartLine, Product, DeliveryZone, PromoCode } from './types';
import { NON_PIECE_CATEGORIES } from '@/data/categories';

/** Extras and drinks are not sushi pieces */
export const sushiPieces = (p: Product) => (NON_PIECE_CATEGORIES.includes(p.category) ? 0 : p.pieces);

export const unitPrice = (p: Product) => (p.promoPrice != null && p.promoPrice > 0 ? p.promoPrice : p.price);

export interface LineView {
  key: string;
  type: 'product' | 'box';
  title: string;
  qty: number;
  unit: number;
  total: number;
  pieces: number; // per unit
  details?: { name: string; qty: number; pieces: number; price: number }[];
  product?: Product;
}

export function describeLines(lines: CartLine[], products: Record<string, Product>): LineView[] {
  const out: LineView[] = [];
  for (const l of lines) {
    if (l.type === 'product') {
      const p = products[l.productId];
      if (!p) continue;
      const u = unitPrice(p);
      out.push({ key: l.key, type: 'product', title: p.name, qty: l.qty, unit: u, total: u * l.qty, pieces: sushiPieces(p), product: p });
    } else {
      const details = l.components
        .map((c) => {
          const p = products[c.productId];
          return p ? { name: p.name, qty: c.qty, pieces: sushiPieces(p) * c.qty, price: unitPrice(p) * c.qty } : null;
        })
        .filter(Boolean) as LineView['details'];
      const unit = details!.reduce((s, d) => s + d.price, 0);
      const pieces = details!.reduce((s, d) => s + (d.name ? d.pieces : 0), 0);
      out.push({ key: l.key, type: 'box', title: l.name, qty: l.qty, unit, total: unit * l.qty, pieces, details });
    }
  }
  return out;
}

export function promoDiscount(promo: PromoCode | null, subtotal: number): number {
  if (!promo || !promo.active) return 0;
  if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) return 0;
  if (subtotal < promo.minOrder) return 0;
  const d = promo.type === 'percent' ? (subtotal * promo.value) / 100 : promo.value;
  return Math.round(Math.min(d, subtotal) * 100) / 100;
}

export interface Totals {
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  pieces: number;
  count: number;
}

export function computeTotals(views: LineView[], zone: DeliveryZone | null, promo: PromoCode | null): Totals {
  const subtotal = Math.round(views.reduce((s, v) => s + v.total, 0) * 100) / 100;
  const pieces = views.reduce((s, v) => s + v.pieces * v.qty, 0);
  const count = views.reduce((s, v) => s + v.qty, 0);
  const discount = promoDiscount(promo, subtotal);
  const delivery = zone ? zone.fee : 0;
  return { subtotal, discount, delivery, total: Math.round((subtotal - discount + delivery) * 100) / 100, pieces, count };
}

/** Flattens cart lines into items for the place_order RPC */
export function flattenForOrder(lines: CartLine[]) {
  const items: { product_id: string; qty: number; group_label: string | null }[] = [];
  for (const l of lines) {
    if (l.type === 'product') items.push({ product_id: l.productId, qty: l.qty, group_label: null });
    else for (let i = 0; i < l.qty; i++) l.components.forEach((c) => items.push({ product_id: c.productId, qty: c.qty, group_label: `${l.name}${l.qty > 1 ? ` #${i + 1}` : ''}` }));
  }
  return items;
}
