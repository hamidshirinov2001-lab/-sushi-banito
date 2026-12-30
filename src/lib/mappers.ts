/* Maps between database rows (snake_case) and app types (camelCase). */
import type { Product, DeliveryZone, Branch, PromoCode } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const productFromRow = (r: any): Product => ({
  id: r.id,
  name: r.name,
  category: r.category,
  pieces: r.pieces,
  price: Number(r.price),
  promoPrice: r.promo_price == null ? null : Number(r.promo_price),
  promoUntil: r.promo_until, // undefined (column not in the database yet) is left out when saving
  description: r.description ?? '',
  ingredients: r.ingredients ?? [],
  imageUrl: r.image_url,
  imageMeta: r.image_meta ?? null,
  visual: r.visual,
  badges: r.badges ?? [],
  isBestseller: r.is_bestseller,
  active: r.active,
  inBuilder: r.in_builder,
  sort: r.sort ?? 0,
  isPlaceholder: r.is_placeholder,
});

export const productToRow = (p: Product) => ({
  id: p.id,
  name: p.name,
  category: p.category,
  pieces: p.pieces,
  price: p.price,
  promo_price: p.promoPrice ?? null,
  promo_until: p.promoUntil,
  description: p.description,
  ingredients: p.ingredients,
  image_url: p.imageUrl ?? null,
  image_meta: p.imageMeta ?? null,
  visual: p.visual,
  badges: p.badges,
  is_bestseller: p.isBestseller,
  active: p.active,
  in_builder: p.inBuilder,
  sort: p.sort,
  is_placeholder: p.isPlaceholder,
});

export const zoneFromRow = (r: any): DeliveryZone => ({ id: r.id, name: r.name, fee: Number(r.fee), active: r.active, sort: r.sort ?? 0 });
export const zoneToRow = (z: DeliveryZone) => ({ id: z.id, name: z.name, fee: z.fee, active: z.active, sort: z.sort });

export const branchFromRow = (r: any): Branch => ({
  id: r.id,
  name: r.name,
  address: r.address ?? '',
  phone: r.phone ?? '',
  whatsapp: r.whatsapp ?? '',
  hours: r.hours ?? '',
  // undefined (column not in the database yet) is left out when saving
  openTime: r.open_time,
  closeTime: r.close_time,
  coverage: r.coverage ?? '',
  zoneIds: r.zone_ids && r.zone_ids.length ? r.zone_ids : 'all',
  available: r.available,
  isPlaceholder: r.is_placeholder,
});
export const branchToRow = (b: Branch) => ({
  id: b.id,
  name: b.name,
  address: b.address,
  phone: b.phone,
  whatsapp: b.whatsapp,
  hours: b.hours,
  open_time: b.openTime === '' ? null : b.openTime,
  close_time: b.closeTime === '' ? null : b.closeTime,
  coverage: b.coverage,
  zone_ids: b.zoneIds === 'all' ? [] : b.zoneIds,
  available: b.available,
  is_placeholder: b.isPlaceholder,
});

export const promoFromRow = (r: any): PromoCode => ({
  code: r.code,
  type: r.type,
  value: Number(r.value),
  minOrder: Number(r.min_order ?? 0),
  active: r.active,
  expiresAt: r.expires_at,
  firstOrderOnly: r.first_order_only,
});
export const promoToRow = (p: PromoCode) => ({
  code: p.code.toUpperCase(),
  type: p.type,
  value: p.value,
  min_order: p.minOrder,
  active: p.active,
  expires_at: p.expiresAt || null,
  first_order_only: p.firstOrderOnly,
});
