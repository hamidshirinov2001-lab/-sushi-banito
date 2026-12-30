/*
 * Sushi cake: the design a customer makes, its rules and prices, and the arrangement engine.
 * Pure functions without React or three.js, shared by the builder, the cart, checkout, the admin panel and the tests.
 * The server (cake_quote / place_order in supabase/phase4) checks and prices everything again; what is computed here is for display.
 */
import type { Product, VisualKind } from './types';
import { unitPrice } from './pricing';

export type CakeType = 'classic' | 'large' | 'tiers' | 'custom';
export type CakeShape = 'round' | 'heart' | 'square';
export type CakePattern = 'rings' | 'slices' | 'mix' | 'spiral';
export type CakeTheme = 'birthday' | 'minimal' | 'romantic' | 'celebration';
export type CakePlate = 'slate' | 'ceramic' | 'wood';
export type CakeBase = 'burgundy' | 'ivory' | 'gold' | 'green';
/** decorations the preview can draw; the owner may add others in the admin panel, which are listed and priced but not drawn */
export const DRAWN: Record<string, string> = { topper: 'Ad günü topperi', candles: 'Şamlar', lettering: 'Yazı lövhəsi', ornaments: 'Bayram bəzəkləri' };

export interface CakeItem {
  productId: string;
  qty: number;
}
export interface CakeDesign {
  /** unique id of this design: the server accepts it once */
  ref: string;
  type: CakeType;
  shape: CakeShape;
  pattern: CakePattern;
  plate: CakePlate;
  base: CakeBase;
  theme: CakeTheme;
  items: CakeItem[];
  decorations: string[];
  occasion: string;
  date: string;
  time: string;
  inscription: string;
  notes: string;
}

/** Settings the owner controls (admin panel → Sushi tortları); served by cake_config(). */
export interface CakeConfig {
  enabled: boolean;
  fee: number;
  min_rolls: number;
  min_set_pieces: number;
  lead_days: number;
  max_days: number;
  products: string[];
  types: { id: CakeType; on: boolean; min: number; max: number }[];
  plates: { id: CakePlate; on: boolean }[];
  bases: { id: CakeBase; on: boolean }[];
  decorations: { id: string; name: string; price: number; on: boolean }[];
  inscription: { on: boolean; max: number };
}

export const TYPE_INFO: Record<CakeType, { name: string; sub: string }> = {
  classic: { name: 'Klassik dairəvi', sub: 'Bir tort, iki qat' },
  large: { name: 'Böyük dairəvi', sub: 'Geniş süfrə üçün' },
  tiers: { name: 'İki mərtəbəli', sub: 'Üst mərtəbə ayrıca altlıqda' },
  custom: { name: 'Xüsusi düzülüş', sub: 'Ürək və ya kvadrat' },
};
export const SHAPE_NAME: Record<CakeShape, string> = { round: 'Dairə', heart: 'Ürək', square: 'Kvadrat' };
export const PATTERNS: { id: CakePattern; name: string }[] = [
  { id: 'rings', name: 'Halqalar' },
  { id: 'slices', name: 'Dilimlər' },
  { id: 'spiral', name: 'Spiral' },
  { id: 'mix', name: 'Qarışıq' },
];
export const PLATE_NAME: Record<CakePlate, string> = { slate: 'Qara daş', ceramic: 'Ağ keramika', wood: 'Taxta' };
export const BASES: Record<CakeBase, { name: string; color: string }> = {
  burgundy: { name: 'Bordo', color: '#7d0a0e' },
  ivory: { name: 'Fil sümüyü', color: '#efe6d3' },
  gold: { name: 'Qızılı', color: '#b98f45' },
  green: { name: 'Yaşıl', color: '#3f6b34' },
};
/** A theme sets the mood of the preview and suggests a base and a plate; it is passed on to the kitchen as a wish. */
export const THEMES: Record<CakeTheme, { name: string; base: CakeBase; plate: CakePlate; glow: string; light: string }> = {
  birthday: { name: 'Ad günü', base: 'gold', plate: 'slate', glow: '#5a3413', light: '#ffb066' },
  minimal: { name: 'Minimal', base: 'ivory', plate: 'ceramic', glow: '#34343a', light: '#ffffff' },
  romantic: { name: 'Romantik', base: 'burgundy', plate: 'slate', glow: '#5c1019', light: '#ff8f8f' },
  celebration: { name: 'Bayram', base: 'green', plate: 'wood', glow: '#2f3a1c', light: '#ffe0a0' },
};
export const OCCASIONS: { id: string; name: string }[] = [
  { id: 'birthday', name: 'Ad günü' },
  { id: 'anniversary', name: 'İldönümü' },
  { id: 'romantic', name: 'Romantik gün' },
  { id: 'celebration', name: 'Bayram, təbrik' },
  { id: 'corporate', name: 'Korporativ tədbir' },
  { id: 'other', name: 'Digər' },
];
export const occasionName = (id: string) => OCCASIONS.find((o) => o.id === id)?.name ?? id;
export const typeName = (d: Pick<CakeDesign, 'type' | 'shape'>) => (d.type === 'custom' ? `Xüsusi: ${SHAPE_NAME[d.shape].toLowerCase()}` : TYPE_INFO[d.type].name);

export const newRef = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export const emptyDesign = (): CakeDesign => ({
  ref: newRef(), type: 'classic', shape: 'round', pattern: 'rings', plate: 'slate', base: 'burgundy', theme: 'birthday',
  items: [], decorations: [], occasion: 'birthday', date: '', time: '', inscription: '', notes: '',
});

// ------------------------------------------------------------------------------------------------ rules

/** Approved by the owner, on the menu, and with a known piece count. Anything unclear is left out, not guessed. */
export function eligible(p: Product | undefined, cfg: CakeConfig): p is Product {
  if (!p || p.active === false || !cfg.products?.includes(p.id) || !(p.pieces >= 2)) return false;
  return p.category === 'rolls' || (p.category === 'sets' && p.pieces >= cfg.min_set_pieces);
}

export interface CakeCount {
  rolls: number;
  pieces: number;
  hasSet: boolean;
  /** the minimum (enough rolls, or one big set) is met */
  enough: boolean;
  /** rolls still missing for the roll route */
  missingRolls: number;
}
export function countCake(items: CakeItem[], byId: Record<string, Product>, cfg: CakeConfig): CakeCount {
  let rolls = 0, pieces = 0, hasSet = false;
  for (const i of items) {
    const p = byId[i.productId];
    if (!eligible(p, cfg)) continue;
    pieces += p.pieces * i.qty;
    if (p.category === 'sets') hasSet = true;
    else rolls += i.qty;
  }
  const missingRolls = Math.max(0, cfg.min_rolls - rolls);
  return { rolls, pieces, hasSet, enough: hasSet || missingRolls === 0, missingRolls };
}

export interface CakePrice {
  products: number;
  fee: number;
  decorations: { id: string; name: string; price: number }[];
  decorationTotal: number;
  total: number;
}
const r2 = (n: number) => Math.round(n * 100) / 100;
export function priceCake(d: Pick<CakeDesign, 'items' | 'decorations'>, byId: Record<string, Product>, cfg: Pick<CakeConfig, 'fee' | 'decorations'>): CakePrice {
  const products = r2(d.items.reduce((s, i) => s + (byId[i.productId] ? unitPrice(byId[i.productId]) * i.qty : 0), 0));
  const decorations = cfg.decorations.filter((x) => x.on && d.decorations.includes(x.id)).map(({ id, name, price }) => ({ id, name, price: Number(price) }));
  const decorationTotal = r2(decorations.reduce((s, x) => s + x.price, 0));
  const fee = Number(cfg.fee);
  return { products, fee, decorations, decorationTotal, total: r2(products + fee + decorationTotal) };
}

/** Today in Baku plus `n` days, as YYYY-MM-DD. */
export const bakuDay = (n = 0, now = Date.now()) => new Date(now + 4 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);

/** The first thing that stops this design from being ordered, with the builder step where it is fixed. */
export function cakeProblem(d: CakeDesign, byId: Record<string, Product>, cfg: CakeConfig | null): { step: number; text: string } | null {
  if (!cfg?.enabled) return { step: 1, text: 'Sushi tortu sifarişi hazırda qəbul olunmur.' };
  const type = cfg.types.find((t) => t.id === d.type && t.on);
  if (!type) return { step: 1, text: 'Seçdiyiniz tort növü hazırda təklif olunmur. Başqa növ seçin.' };
  if (d.items.some((i) => !eligible(byId[i.productId], cfg))) return { step: 2, text: 'Seçdiyiniz məhsullardan biri artıq tort üçün təklif olunmur. Seçimi yeniləyin.' };
  const c = countCake(d.items, byId, cfg);
  if (!c.enough) return { step: 2, text: minimumText(cfg, Object.values(byId).some((p) => p.category === 'sets' && eligible(p, cfg))) };
  const fit = fitProblem(d, c.pieces, cfg);
  if (fit) return { step: 1, text: fit.text };
  if (!cfg.plates.some((x) => x.id === d.plate && x.on) || !cfg.bases.some((x) => x.id === d.base && x.on)) return { step: 3, text: 'Seçdiyiniz boşqab və ya altlıq hazırda yoxdur. Başqasını seçin.' };
  if (d.decorations.some((x) => !cfg.decorations.some((y) => y.id === x && y.on))) return { step: 3, text: 'Seçdiyiniz bəzək hazırda yoxdur. Dizaynı yeniləyin.' };
  if (!OCCASIONS.some((o) => o.id === d.occasion)) return { step: 4, text: 'Münasibəti seçin.' };
  if (!d.date) return { step: 4, text: 'Tədbirin tarixini seçin.' };
  if (d.date < bakuDay(cfg.lead_days) || d.date > bakuDay(cfg.max_days)) return { step: 4, text: `Tarix ən tezi ${azDate(bakuDay(cfg.lead_days))} ola bilər.` };
  if (d.inscription.trim() && (!cfg.inscription.on || d.inscription.trim().length > cfg.inscription.max)) return { step: 4, text: 'Yazını qısaldın.' };
  return null;
}
/** `sets`: whether a set can be chosen at all; without one only the roll route is mentioned */
export const minimumText = (cfg: CakeConfig, sets = true) => `Minimum sifariş: ${cfg.min_rolls} roll${sets ? ` və ya ən azı ${cfg.min_set_pieces} ədədlik set` : ''}.`;
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
export const azDate = (iso: string) => (/^\d{4}-\d\d-\d\d/.test(iso) ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : iso);

/** Range of pieces a type can carry: the owner's limits, never more than what physically fits the arrangement. */
export function typeRange(type: CakeType, shape: CakeShape, cfg: CakeConfig): { min: number; max: number } {
  const t = cfg.types.find((x) => x.id === type);
  const g = GEOMETRY_RANGE[type === 'custom' ? (shape === 'square' ? 'square' : 'heart') : type];
  return { min: Math.max(t?.min ?? g.min, g.min), max: Math.min(t?.max ?? g.max, g.max) };
}
export function fitProblem(d: Pick<CakeDesign, 'type' | 'shape'>, pieces: number, cfg: CakeConfig): { text: string; suggest: CakeType | null } | null {
  const { min, max } = typeRange(d.type, d.shape, cfg);
  if (pieces >= min && pieces <= max) return null;
  const order: CakeType[] = ['classic', 'large', 'tiers', 'custom'];
  const suggest = order.find((id) => id !== d.type && cfg.types.some((t) => t.id === id && t.on) && pieces >= typeRange(id, 'heart', cfg).min && pieces <= typeRange(id, 'heart', cfg).max) ?? null;
  const why = pieces > max ? `“${typeName({ ...d } as CakeDesign)}” ən çoxu ${max} ədəd götürür, seçiminiz ${pieces} ədəddir.` : `“${typeName({ ...d } as CakeDesign)}” üçün ən azı ${min} ədəd lazımdır, seçiminiz ${pieces} ədəddir.`;
  return { suggest, text: suggest ? `${why} “${TYPE_INFO[suggest].name}” bu seçimə uyğundur.` : pieces > max ? `${why} Bir neçə məhsulu azaldın.` : why };
}

// ------------------------------------------------------------------------------------------------ arrangement

/** Distances are in piece diameters: a piece is 1 wide, neighbours stand 1.05 apart, so nothing overlaps. */
export const GAP = 1.05;
/** height of one layer, in the same unit */
export const LAYER = 0.49;
const UPPER_GAP = 0.2;

export interface Slot {
  x: number;
  z: number;
  /** height of the piece's underside above the plate */
  y: number;
  tier: 0 | 1;
  layer: number;
  ring: number;
  /** nothing stands on this piece */
  open: boolean;
}
export interface CakeLayout {
  slots: Slot[];
  /** radius (from the centre) that holds every piece completely */
  radius: number;
  /** the raised board of a two-tier cake */
  stand: { y: number; radius: number } | null;
  /** highest point */
  top: number;
}

type P2 = { x: number; z: number; ring: number };
const ringCount = (k: number) => (k === 0 ? 1 : Math.floor(Math.PI / Math.asin(1 / (2 * k)) + 1e-9));
function disc(rings: number, from = 0): P2[] {
  const out: P2[] = [];
  for (let k = from; k <= rings; k++) {
    const n = ringCount(k);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (k % 2 ? 0 : Math.PI / Math.max(1, n));
      out.push({ x: k * GAP * Math.cos(a), z: k * GAP * Math.sin(a), ring: k });
    }
  }
  return out;
}
function square(side: number): P2[] {
  const out: P2[] = [];
  const h = (side - 1) / 2;
  for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) out.push({ x: (c - h) * GAP, z: (r - h) * GAP, ring: Math.round(Math.max(Math.abs(c - h), Math.abs(r - h))) });
  return out;
}
/** Hexagonal grid inside a heart outline; symmetric about the vertical axis. */
function heart(): P2[] {
  const out: P2[] = [];
  const S = 3.55;
  const inside = (x: number, y: number) => {
    const u = x / S, v = y / S + 0.12;
    return Math.pow(u * u + v * v - 0.82, 3) - u * u * v * v * v <= 0;
  };
  const dy = (GAP * Math.sqrt(3)) / 2;
  for (let r = -6; r <= 6; r++)
    for (let c = -7; c <= 7; c++) {
      const x = (c + (r & 1 ? 0.5 : 0)) * GAP, y = r * dy;
      if (inside(x, y)) out.push({ x, z: -y, ring: Math.round(Math.hypot(x, y) / GAP) });
    }
  return out;
}
const byCentre = (a: P2, b: P2) => a.ring - b.ring || Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z) || Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x);

const HEART = heart().sort(byCentre);
const count = (rings: number, from = 0) => disc(rings, from).length;
export const GEOMETRY_RANGE = {
  classic: { min: count(3), max: count(3) * 2 },
  large: { min: count(4), max: count(4) * 2 },
  tiers: { min: count(3, 1) + count(2), max: (count(3, 1) + count(2)) * 2 },
  heart: { min: HEART.length, max: HEART.length * 2 },
  square: { min: 36, max: 98 },
};

/**
 * Places `n` pieces. The bottom layer is always complete, and every upper piece stands exactly on the piece below it,
 * so nothing floats; the second layer grows from the middle (from the rim on the lower tier, where the middle is hidden).
 * Returns null when this arrangement cannot carry `n` pieces. With `partial`, a selection that is still too small is shown as
 * one unfinished layer that grows from the middle.
 */
export function layoutCake(type: CakeType, shape: CakeShape, n: number, partial = false): CakeLayout | null {
  const slots: Slot[] = [];
  let radius = 0;
  const put = (points: P2[], layer: number, tier: 0 | 1, base: number) => {
    for (const p of points) {
      slots.push({ x: p.x, z: p.z, y: base + layer * LAYER, tier, layer, ring: p.ring, open: true });
      radius = Math.max(radius, Math.hypot(p.x, p.z) + 0.5);
    }
  };
  let stand: CakeLayout['stand'] = null;
  const R0 = GEOMETRY_RANGE[type === 'custom' ? (shape === 'square' ? 'square' : 'heart') : type];
  if (partial && n > 0 && n < R0.min) {
    const pts = type === 'custom' ? (shape === 'square' ? square(6).sort(byCentre) : HEART) : disc(type === 'large' ? 4 : 3).sort(byCentre);
    // (the lower tier has no middle piece, so an unfinished two-tier cake can be longer than one disc)
    put(pts.slice(0, n), 0, 0, 0);
    put(pts.slice(0, Math.max(0, n - pts.length)), 1, 0, 0);
    for (const s of slots) s.open = !slots.some((o) => o.layer === s.layer + 1 && o.x === s.x && o.z === s.z);
    return { slots, radius: Math.max(...pts.map((p) => Math.hypot(p.x, p.z))) + 0.5, stand: null, top: Math.max(...slots.map((s) => s.y)) + LAYER };
  }
  if (type === 'tiers') {
    const low = disc(3, 1), up = disc(2).sort(byCentre);
    const R = GEOMETRY_RANGE.tiers;
    if (n < R.min || n > R.max) return null;
    const rest = n - R.min;
    const low2 = [...low].sort((a, b) => b.ring - a.ring).slice(0, Math.min(rest, low.length));
    const up2 = up.slice(0, Math.max(0, rest - low.length));
    const y = (low2.length ? 2 : 1) * LAYER + UPPER_GAP;
    put(low, 0, 0, 0);
    put(low2, 1, 0, 0);
    put(up, 0, 1, y);
    put(up2, 1, 1, y);
    stand = { y, radius: 2 * GAP + 0.62 };
  } else {
    let pts: P2[];
    if (type === 'custom' && shape === 'square') {
      const side = n > 72 ? 7 : 6;
      if (n < side * side || n > side * side * 2) return null;
      pts = square(side).sort(byCentre);
    } else {
      pts = type === 'custom' ? HEART : disc(type === 'large' ? 4 : 3).sort(byCentre);
      if (n < pts.length || n > pts.length * 2) return null;
    }
    put(pts, 0, 0, 0);
    put(pts.slice(0, n - pts.length), 1, 0, 0);
  }
  for (const s of slots) s.open = !slots.some((o) => o.tier === s.tier && o.layer === s.layer + 1 && o.x === s.x && o.z === s.z);
  return { slots, radius, stand, top: Math.max(...slots.map((s) => s.y)) + LAYER };
}

/** Looks used for a set, whose exact contents are not in the menu data: an approximate mix, and the page says so. */
const SET_LOOKS: VisualKind[] = ['philadelphia', 'california', 'maki', 'cheese', 'dragon'];
const HOT_SET_LOOKS: VisualKind[] = ['hot-salmon', 'hot-crab', 'hot-chicken'];

export interface CakePiece {
  slot: Slot;
  kind: VisualKind;
}
/** Decides which roll stands where. Each pattern is an order of the places; products then fill them one after another. */
export function arrange(design: Pick<CakeDesign, 'type' | 'shape' | 'pattern' | 'items'>, byId: Record<string, Pick<Product, 'pieces' | 'visual' | 'category' | 'name'>>, partial = false): { layout: CakeLayout; pieces: CakePiece[] } | null {
  const groups: VisualKind[][] = [];
  for (const i of design.items) {
    const p = byId[i.productId];
    if (!p) continue;
    const n = p.pieces * i.qty;
    if (p.category === 'sets') {
      const looks = /hot|isti/i.test(p.name) ? HOT_SET_LOOKS : SET_LOOKS;
      looks.forEach((k, j) => groups.push(Array(Math.floor(n / looks.length) + (j < n % looks.length ? 1 : 0)).fill(k)));
    } else groups.push(Array(n).fill(p.visual));
  }
  const total = groups.reduce((s, g) => s + g.length, 0);
  const layout = total ? layoutCake(design.type, design.shape, total, partial) : null;
  if (!layout) return null;
  const ang = (s: Slot) => (Math.atan2(s.z, s.x) + Math.PI * 2) % (Math.PI * 2);
  const twist = (s: Slot) => (ang(s) + s.ring * 0.55) % (Math.PI * 2);
  const low = (a: Slot, b: Slot) => a.y - b.y || a.ring - b.ring || ang(a) - ang(b);
  // rings: visible places first, from the rim inwards, so each product forms its own bands
  const order: Record<CakePattern, (a: Slot, b: Slot) => number> = {
    rings: (a, b) => b.ring - a.ring || a.tier - b.tier || a.layer - b.layer || ang(a) - ang(b),
    slices: (a, b) => ang(a) - ang(b) || low(a, b),
    spiral: (a, b) => twist(a) - twist(b) || low(a, b),
    mix: low,
  };
  const slots = [...layout.slots].sort(order[design.pattern]);
  let kinds: VisualKind[];
  if (design.pattern === 'mix') {
    // evenly interleaved: always take from the group that is furthest behind its share
    const used = groups.map(() => 0);
    kinds = slots.map((_, i) => {
      let best = 0, gap = -Infinity;
      groups.forEach((g, j) => {
        const behind = used[j] < g.length ? ((i + 1) * g.length) / total - used[j] : -Infinity;
        if (behind > gap) { gap = behind; best = j; }
      });
      return groups[best][used[best]++];
    });
  } else kinds = groups.flat();
  return { layout, pieces: slots.map((slot, i) => ({ slot, kind: kinds[i] })) };
}

/** What place_order receives for the cake; no prices are sent. */
export const cakePayload = (d: CakeDesign) => ({
  ref: d.ref, type: d.type, shape: d.shape, pattern: d.pattern, plate: d.plate, base: d.base, theme: d.theme,
  items: d.items.map((i) => ({ product_id: i.productId, qty: i.qty })),
  decorations: d.decorations, occasion: d.occasion, date: d.date, time: d.time, inscription: d.inscription.trim(), notes: d.notes.trim(),
});

export const CAKE_ERRORS: Record<string, string> = {
  cake_disabled: 'Sushi tortu sifarişi hazırda qəbul olunmur.',
  cake_type: 'Seçdiyiniz tort növü hazırda təklif olunmur. Tortu redaktə edin.',
  cake_design: 'Seçdiyiniz dizayn hazırda təklif olunmur. Tortu redaktə edin.',
  cake_occasion: 'Tort üçün münasibəti seçin.',
  cake_minimum: 'Tort üçün minimum say yığılmayıb. Tortu redaktə edin.',
  cake_product: 'Tortdakı bir məhsul artıq təklif olunmur. Tortu redaktə edin.',
  cake_quantity: 'Tortdakı məhsul sayını yoxlayın.',
  cake_capacity: 'Seçim bu tort növünə sığmır. Tortu redaktə edin.',
  cake_decoration: 'Seçdiyiniz bəzək hazırda yoxdur. Tortu redaktə edin.',
  cake_inscription: 'Tortun yazısını qısaldın və ya silin.',
  cake_date: 'Tədbir tarixini yeniləyin: seçilən tarix artıq mümkün deyil.',
  cake_ref: 'Tortu yenidən səbətə əlavə edin.',
  cake_duplicate: 'Bu tort artıq sifariş edilib. “Sifarişlərim” bölməsinə baxın. Yeni tort üçün onu yenidən hazırlayın.',
};

/** Payment details a customer can act on. An empty or very short text is treated as "not written yet". */
export const payInfoReady = (s?: string | null) => (s ?? '').trim().length >= 10;
/** A card number that looks mistyped (staff only see this as a warning); null = nothing suspicious. */
export function payInfoDoubt(s: string): string | null {
  for (const [m] of s.matchAll(/\d(?:[ -]?\d){12,18}/g)) {
    const n = m.replace(/\D/g, '');
    if (n.startsWith('994')) continue; // a phone number
    const luhn = [...n].reverse().reduce((t, c, i) => t + (i % 2 ? (Number(c) * 2 > 9 ? Number(c) * 2 - 9 : Number(c) * 2) : Number(c)), 0) % 10 === 0;
    if (n.length !== 16 || !luhn) return `Kart nömrəsini yoxlayın: ${n.length !== 16 ? `${n.length} rəqəm yazılıb, 16 olmalıdır` : 'rəqəmlərdə səhv ola bilər'}.`;
  }
  return null;
}

/** Payment is a status of its own (cake_orders.payment_status), next to the order status (orders.status). */
export type CakePayment = 'none' | 'awaiting' | 'paid' | 'refunded';
export const PAYMENT_STATUS: Record<CakePayment, { label: string; admin: string }> = {
  none: { label: 'Hələ ödəniş lazım deyil', admin: 'Ödəniş istənilməyib' },
  awaiting: { label: 'Ödəniş gözlənilir', admin: 'Ödəniş gözlənilir' },
  paid: { label: 'Ödəniş təsdiqləndi', admin: 'Ödənilib' },
  refunded: { label: 'Məbləğ qaytarılıb', admin: 'Geri qaytarılıb' },
};
/** Order status of a cake as the customer reads it. */
export const CAKE_STATUS: Record<string, string> = {
  new: 'Operator təsdiqi gözlənilir', confirmed: 'Operator təsdiqlədi', preparing: 'Hazırlanma mərhələsində', ready: 'Hazırdır',
  on_the_way: 'Kuryerdə', completed: 'Çatdırıldı', cancelled: 'Ləğv edildi',
};
/** What the database refuses to do with a cake order (admin panel). */
export const FLOW_ERRORS: Record<string, string> = {
  cake_unconfirmed: 'Əvvəlcə sifarişi “Sushi tortları” bölməsində təsdiqləyin.',
  cake_unpaid: 'Ödəniş təsdiqlənməyib. Hazırlanmaya yalnız ödənişdən sonra keçmək olar.',
  cake_state: 'Sifarişin vəziyyəti artıq dəyişib. Siyahını yeniləyin.',
  cake_missing: 'Bu sifarişdə sushi tort yoxdur.',
  cake_date: 'Tarix sorğunun göndərildiyi gündən ən azı 2 gün sonra olmalıdır.',
  cake_price: 'Yekun məbləği yoxlayın: çatdırılmadan çox olmalıdır, qəpik iki rəqəmdən artıq yazılmır.',
  cake_payment_info: 'Ödəniş məlumatını tam yazın: hara və necə ödəmək lazımdır.',
  invalid_branch: 'Filial seçin.',
  forbidden: 'Bu əməliyyat üçün admin girişi lazımdır.',
};
export const flowError = (m: string) => FLOW_ERRORS[m] ?? m;
