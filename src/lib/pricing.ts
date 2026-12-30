import type { CartLine, Product, DeliveryZone, PromoCode } from './types';
import { azDate, occasionName, priceCake, typeName, type CakeConfig, type CakeDesign } from './cake';
import { NON_PIECE_CATEGORIES } from '@/data/categories';

/** Extras and drinks are not sushi pieces */
/** a set whose piece count the restaurant has not entered yet */
export const piecesUnknown = (p: Pick<Product, 'category' | 'pieces'>) => p.category === 'sets' && !p.pieces;
export const piecesText = (n: number, uncounted?: boolean) => (uncounted ? `${n} əd. + set` : String(n));
export const sushiPieces = (p: Product) => (NON_PIECE_CATEGORIES.includes(p.category) ? 0 : p.pieces);

/** The same rule as in place_order() and cake_quote() in the database, which has the last word when an order is placed. */
export const promoRunning = (p: Pick<Product, 'promoPrice' | 'promoUntil'>, at = Date.now()) => p.promoPrice != null && p.promoPrice > 0 && !(p.promoUntil && Date.parse(p.promoUntil) <= at);
export const unitPrice = (p: Product) => (promoRunning(p) ? p.promoPrice! : p.price);

export interface LineView {
  key: string;
  type: 'product' | 'box' | 'cake';
  title: string;
  qty: number;
  unit: number;
  total: number;
  pieces: number; // per unit
  details?: { name: string; qty: number; pieces: number; price: number }[];
  product?: Product;
  /** part of `total` that a promo code does not lower (cake preparation fee and decorations) */
  fees?: number;
  /** further lines for the summary, the receipt and WhatsApp */
  extra?: { label: string; value: string }[];
  design?: CakeDesign;
}

const moneyOf = (n: number) => `${(Math.round(n * 100) / 100).toFixed(2)} ₼`;

export function describeLines(lines: CartLine[], products: Record<string, Product>, cake: CakeConfig | null = null): LineView[] {
  const out: LineView[] = [];
  for (const l of lines) {
    if (l.type === 'product') {
      const p = products[l.productId];
      if (!p) continue;
      const u = unitPrice(p);
      out.push({ key: l.key, type: 'product', title: p.name, qty: l.qty, unit: u, total: u * l.qty, pieces: sushiPieces(p), product: p });
    } else if (l.type === 'cake') {
      const d = l.design;
      const price = priceCake(d, products, cake ?? { fee: 20, decorations: [] });
      const details = d.items.flatMap((c) => {
        const p = products[c.productId];
        return p ? [{ name: p.name, qty: c.qty, pieces: sushiPieces(p) * c.qty, price: unitPrice(p) * c.qty }] : [];
      });
      out.push({
        key: l.key, type: 'cake', title: 'Sushi tortu', qty: 1, unit: price.total, total: price.total, fees: price.fee + price.decorationTotal,
        pieces: details.reduce((s, x) => s + x.pieces, 0), details, design: d,
        extra: [
          { label: 'Növ', value: typeName(d) },
          { label: 'Münasibət', value: occasionName(d.occasion) },
          { label: 'Tarix', value: d.date ? `${azDate(d.date)}${d.time ? `, saat ${d.time}` : ''} (təsdiqlənməlidir)` : 'seçilməyib' },
          ...(d.inscription.trim() ? [{ label: 'Yazı', value: `“${d.inscription.trim()}”` }] : []),
          { label: 'Tortun hazırlanması', value: moneyOf(price.fee) },
          ...price.decorations.map((x) => ({ label: `Bəzək: ${x.name}`, value: moneyOf(x.price) })),
          ...(d.notes.trim() ? [{ label: 'Tort qeydi', value: d.notes.trim() }] : []),
        ],
      });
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
  /** true when a set without a known piece count is in the cart: "pieces" is then only a part */
  uncounted?: boolean;
  count: number;
}

/** Promo codes apply to product prices only, as on the server. */
export const promoBase = (views: LineView[]) => Math.round(views.reduce((s, v) => s + v.total - (v.fees ?? 0), 0) * 100) / 100;

export function computeTotals(views: LineView[], zone: DeliveryZone | null, promo: PromoCode | null): Totals {
  const subtotal = Math.round(views.reduce((s, v) => s + v.total, 0) * 100) / 100;
  const pieces = views.reduce((s, v) => s + v.pieces * v.qty, 0);
  const count = views.reduce((s, v) => s + v.qty, 0);
  const discount = promoDiscount(promo, promoBase(views));
  const delivery = zone ? zone.fee : 0;
  return { subtotal, discount, delivery, total: Math.round((subtotal - discount + delivery) * 100) / 100, pieces, uncounted: views.some((v) => v.product && piecesUnknown(v.product)), count };
}

/** Flattens cart lines into items for the place_order RPC (a cake is sent separately, see cakePayload) */
export function flattenForOrder(lines: CartLine[]) {
  const items: { product_id: string; qty: number; group_label: string | null }[] = [];
  for (const l of lines) {
    if (l.type === 'product') items.push({ product_id: l.productId, qty: l.qty, group_label: null });
    else if (l.type === 'box') for (let i = 0; i < l.qty; i++) l.components.forEach((c) => items.push({ product_id: c.productId, qty: c.qty, group_label: `${l.name}${l.qty > 1 ? ` #${i + 1}` : ''}` }));
  }
  return items;
}
