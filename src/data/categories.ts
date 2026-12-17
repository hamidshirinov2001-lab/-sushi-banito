import type { Category } from '@/lib/types';

/**
 * Categories follow the Sushi Banito management program's menu
 * (Banito → sets, Roll → rolls, Snacks → snacks, Sous və içkilər → drinks).
 * `inBuilder` = shown in the 3D box builder.
 */
export const categories: Category[] = [
  { id: 'sets', name: 'Banito setləri', jp: 'セット', inMenu: true, inBuilder: false, sort: 1 },
  { id: 'rolls', name: 'Rollar', jp: '巻き', inMenu: true, inBuilder: true, sort: 2 },
  { id: 'snacks', name: 'Snacks', jp: '小皿', inMenu: true, inBuilder: false, sort: 3 },
  { id: 'drinks', name: 'Sous və içkilər', jp: '飲み物', inMenu: true, inBuilder: false, sort: 4 },
];

const known = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<string, Category>;

/** Lookup that also works for categories created later in the admin panel */
export const categoryById: Record<string, Category> = new Proxy(known, {
  get: (t, k: string) => t[k] ?? { id: k, name: k, jp: '', inMenu: true, inBuilder: false, sort: 99 },
});

/** Categories whose items are not sushi pieces (sauces, drinks) */
export const NON_PIECE_CATEGORIES = ['drinks', 'extras'];
