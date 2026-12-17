import type { Category } from '@/lib/types';

/** Edit names / order / visibility here. `inBuilder` = shown in the 3D box builder. */
export const categories: Category[] = [
  { id: 'sets', name: 'Sushi setləri', jp: 'セット', inMenu: true, inBuilder: false, sort: 1 },
  { id: 'philadelphia', name: 'Philadelphia', jp: 'フィラデルフィア', inMenu: true, inBuilder: true, sort: 2 },
  { id: 'california', name: 'California', jp: 'カリフォルニア', inMenu: true, inBuilder: true, sort: 3 },
  { id: 'cheese', name: 'Pendirli rollar', jp: 'チーズ', inMenu: true, inBuilder: true, sort: 4 },
  { id: 'hot', name: 'İsti rollar', jp: '温', inMenu: true, inBuilder: true, sort: 5 },
  { id: 'maki', name: 'Maki', jp: '巻き', inMenu: true, inBuilder: true, sort: 6 },
  { id: 'tempura', name: 'Tempura', jp: '天ぷら', inMenu: true, inBuilder: true, sort: 7 },
  { id: 'special', name: 'Xüsusi rollar', jp: '特製', inMenu: true, inBuilder: true, sort: 8 },
  { id: 'burgers', name: 'Sushi burgerlər', jp: 'バーガー', inMenu: true, inBuilder: false, sort: 9 },
  { id: 'drinks', name: 'İçkilər', jp: '飲み物', inMenu: true, inBuilder: false, sort: 10 },
  { id: 'extras', name: 'Əlavələr', jp: '添え物', inMenu: true, inBuilder: false, sort: 11 },
];

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<string, Category>;
