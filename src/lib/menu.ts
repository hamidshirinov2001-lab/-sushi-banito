/* How the menu is divided for display. Read-only: nothing here changes a product's category in the database. */
import type { Product } from './types';
import { promoRunning } from './pricing';

export type PlateTone = 'red' | 'green' | 'orange' | 'neutral';

/** The database has one "rolls" category. A hot roll is a roll whose `visual` field is one of the hot-* kinds. */
export const isHotRoll = (p: Pick<Product, 'category' | 'visual'>) => p.category === 'rolls' && p.visual.startsWith('hot-');

export function plateTone(p: Pick<Product, 'category' | 'visual'>): PlateTone {
  if (p.category === 'sets') return 'red';
  if (p.category === 'rolls') return isHotRoll(p) ? 'orange' : 'green';
  return 'neutral';
}

/** Tab id for hot rolls (?cat=hot-rolls). They are also part of "Rollar" (?cat=rolls), as in the database. */
export const HOT_ROLLS = 'hot-rolls';

/** Tab id for sushi burgers (?cat=burgers). In the database they are part of "Snacks" and stay visible there too. */
export const BURGERS = 'burgers';
export const isBurger = (p: Pick<Product, 'category' | 'visual'>) => p.visual === 'burger' && p.category !== 'sets';

export const inTab = (p: Product, tab: string) => tab === 'all' || (tab === HOT_ROLLS ? isHotRoll(p) : tab === BURGERS ? isBurger(p) : p.category === tab);

export const isDiscounted = (p: Product) => promoRunning(p) && p.promoPrice! < p.price;
