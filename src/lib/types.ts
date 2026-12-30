// Central domain types for Sushi Banito

/** Category ids. Known ids are listed; categories added later in the admin still work as plain strings. */
export type CategoryId = 'sets' | 'rolls' | 'snacks' | 'drinks' | (string & {});

/** Visual model used by the procedural 3D engine and generated thumbnails */
export type VisualKind =
  | 'philadelphia'
  | 'california'
  | 'cheese'
  | 'maki'
  | 'hot-crab'
  | 'hot-chicken'
  | 'hot-salmon'
  | 'tempura-shrimp'
  | 'dragon'
  | 'burger'
  | 'drink'
  | 'soy'
  | 'wasabi'
  | 'ginger'
  | 'sauce'
  | 'noodles'
  | 'nigiri'
  | 'edamame'
  | 'snack'
  | 'set';

export type BadgeId = 'bestseller' | 'popular' | 'new' | 'offer';

export interface Category {
  id: CategoryId;
  name: string;
  jp: string;
  inMenu: boolean;
  inBuilder: boolean;
  sort: number;
}

export interface Product {
  id: string;
  name: string;
  category: CategoryId;
  pieces: number;
  price: number;
  /** Promotional price. When set, it is charged instead of `price` */
  promoPrice?: number | null;
  /** End of the promotional price (ISO time); empty = until it is removed. Undefined = the column is not in the database yet */
  promoUntil?: string | null;
  description: string;
  ingredients: string[];
  imageUrl?: string | null;
  /** Real product photo variants (see lib/productImages.ts); absent → pre-rendered 3D image or illustration */
  imageMeta?: import('./productImages').ImageMeta | null;
  visual: VisualKind;
  badges: BadgeId[];
  isBestseller: boolean;
  active: boolean;
  inBuilder: boolean;
  sort: number;
  /** true = price / ingredients are not confirmed by the restaurant yet */
  isPlaceholder: boolean;
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  active: boolean;
  sort: number;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  whatsapp: string;
  hours: string;
  /** Baku time "HH:MM"; empty = not confirmed by the owner yet (no time limit) */
  openTime?: string | null;
  closeTime?: string | null;
  coverage: string; // free-text description of covered areas
  zoneIds: string[] | 'all';
  available: boolean;
  isPlaceholder: boolean;
}

export interface PromoCode {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  expiresAt?: string | null;
  /** Only for a phone number without an earlier (not cancelled) order; enforced in place_order */
  firstOrderOnly?: boolean;
}

// ---- Cart ----
export interface BoxComponent {
  productId: string;
  qty: number;
}

export type CartLine =
  | { key: string; type: 'product'; productId: string; qty: number }
  | { key: string; type: 'box'; name: string; components: BoxComponent[]; qty: number }
  /** a custom sushi cake: one per order, always quantity 1 */
  | { key: string; type: 'cake'; design: import('./cake').CakeDesign; qty: 1 };

export type OrderStatus = 'new' | 'confirmed' | 'preparing' | 'ready' | 'on_the_way' | 'completed' | 'cancelled';
export type PaymentMethod = 'cash' | 'card' | 'online';

export interface CheckoutForm {
  name: string;
  phone: string;
  address: string;
  apartment: string;
  zoneId: string;
  branchId: string;
  notes: string;
  payment: PaymentMethod;
}
