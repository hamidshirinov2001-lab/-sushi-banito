import type { Product } from '@/lib/types';

/**
 * CENTRAL PRODUCT FILE
 * ---------------------------------------------------------------
 * This is the default catalogue. When Supabase is connected, the
 * admin dashboard manages products in the database and this file is
 * only used for the first import ("Standart məlumatları yüklə").
 *
 * isPlaceholder: true  => price / pieces / ingredients are EXAMPLES
 * and must be confirmed by Sushi Banito before going live.
 * The 6 sushi sets use the example prices given in the brief.
 */

type P = Omit<Product, 'active' | 'sort' | 'promoPrice' | 'imageUrl'> & Partial<Pick<Product, 'promoPrice'>>;

const raw: P[] = [
  // ---------- SETS (example prices from the brief) ----------
  { id: 'star-set', name: 'Star Set', category: 'sets', pieces: 42, price: 20.9, description: 'Ən çox sevilən rolların balanslı seçimi — iki nəfər üçün ideal.', ingredients: ['Philadelphia', 'California', 'İsti roll', 'Maki'], visual: 'set', badges: ['bestseller'], isBestseller: true, inBuilder: false, isPlaceholder: true },
  { id: 'ikigai-set', name: 'Ikigai Set', category: 'sets', pieces: 52, price: 22.9, description: 'Soyuq və isti rolların harmoniyası. Yapon fəlsəfəsindən ilhamlanan set.', ingredients: ['Philadelphia', 'Pendirli roll', 'İsti krab', 'Maki'], visual: 'set', badges: ['popular'], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'kyoto-set', name: 'Kyoto Set', category: 'sets', pieces: 68, price: 35, description: 'Premium qızılbalıq rolları və imza sousları ilə böyük set.', ingredients: ['Philadelphia', 'Dragon', 'California', 'İsti qızılbalıq'], visual: 'set', badges: ['offer'], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'family-set', name: 'Family Set', category: 'sets', pieces: 100, price: 45, description: 'Bütün ailə üçün 100 parça — hər zövqə uyğun rollar.', ingredients: ['Philadelphia', 'California', 'İsti rollar', 'Maki', 'Tempura'], visual: 'set', badges: ['bestseller'], isBestseller: true, inBuilder: false, isPlaceholder: true },
  { id: 'ebi-set', name: 'Ebi Set', category: 'sets', pieces: 34, price: 27, description: 'Krevet sevənlər üçün: tempura, ebi rolları və isti krevet.', ingredients: ['Krevet tempura', 'Ebi California', 'İsti roll'], visual: 'set', badges: ['new'], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'big-set', name: 'Big Set', category: 'sets', pieces: 100, price: 42, description: 'Böyük şirkət üçün sərfəli 100 parçalıq set.', ingredients: ['California', 'Maki', 'İsti rollar', 'Pendirli roll'], visual: 'set', badges: ['popular'], isBestseller: false, inBuilder: false, isPlaceholder: true },

  // ---------- PHILADELPHIA ----------
  { id: 'philadelphia-classic', name: 'Philadelphia Classic', category: 'philadelphia', pieces: 8, price: 12.9, description: 'Təzə qızılbalıq, krem pendir və xiyar.', ingredients: ['Qızılbalıq', 'Krem pendir', 'Xiyar', 'Düyü', 'Nori'], visual: 'philadelphia', badges: ['bestseller'], isBestseller: true, inBuilder: true, isPlaceholder: true },
  { id: 'philadelphia-avocado', name: 'Philadelphia Avokado', category: 'philadelphia', pieces: 8, price: 13.9, description: 'Qızılbalıq, krem pendir və yumşaq avokado.', ingredients: ['Qızılbalıq', 'Krem pendir', 'Avokado'], visual: 'philadelphia', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'philadelphia-gold', name: 'Philadelphia Gold', category: 'philadelphia', pieces: 8, price: 15.9, description: 'İkiqat qızılbalıq və unagi sousu.', ingredients: ['Qızılbalıq', 'Krem pendir', 'Unagi sousu'], visual: 'philadelphia', badges: ['new'], isBestseller: false, inBuilder: true, isPlaceholder: true },

  // ---------- CALIFORNIA ----------
  { id: 'california-crab', name: 'California Krab', category: 'california', pieces: 8, price: 9.9, description: 'Krab, avokado, xiyar və tobiko kürüsü.', ingredients: ['Krab', 'Avokado', 'Xiyar', 'Tobiko'], visual: 'california', badges: ['popular'], isBestseller: true, inBuilder: true, isPlaceholder: true },
  { id: 'california-salmon', name: 'California Qızılbalıq', category: 'california', pieces: 8, price: 11.9, description: 'Qızılbalıq, avokado və tobiko.', ingredients: ['Qızılbalıq', 'Avokado', 'Tobiko'], visual: 'california', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'california-ebi', name: 'California Ebi', category: 'california', pieces: 8, price: 12.5, description: 'Krevet, avokado, xiyar və tobiko.', ingredients: ['Krevet', 'Avokado', 'Xiyar', 'Tobiko'], visual: 'california', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },

  // ---------- CHEESE ----------
  { id: 'cheese-salmon', name: 'Cheese Roll Qızılbalıq', category: 'cheese', pieces: 8, price: 10.9, description: 'Krem pendir örtüklü, içində qızılbalıq.', ingredients: ['Krem pendir', 'Qızılbalıq', 'Xiyar'], visual: 'cheese', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'cheese-crab', name: 'Cheese Roll Krab', category: 'cheese', pieces: 8, price: 9.5, description: 'Krem pendir örtüklü krab rolu.', ingredients: ['Krem pendir', 'Krab', 'Avokado'], visual: 'cheese', badges: ['new'], isBestseller: false, inBuilder: true, isPlaceholder: true },

  // ---------- HOT ----------
  { id: 'hot-crab', name: 'İsti Krab', category: 'hot', pieces: 8, price: 9.9, description: 'Qızardılmış tempura rolu, krab və unagi sousu.', ingredients: ['Krab', 'Krem pendir', 'Tempura', 'Unagi sousu'], visual: 'hot-crab', badges: ['bestseller'], isBestseller: true, inBuilder: true, isPlaceholder: true },
  { id: 'hot-chicken', name: 'İsti Toyuq', category: 'hot', pieces: 8, price: 8.9, description: 'Xırtıldayan toyuq rolu, ədviyyatlı sous ilə.', ingredients: ['Toyuq', 'Krem pendir', 'Tempura', 'Spaysi sous'], visual: 'hot-chicken', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'hot-salmon', name: 'İsti Qızılbalıq', category: 'hot', pieces: 8, price: 11.5, description: 'Tempura qızılbalıq, spaysi mayonez.', ingredients: ['Qızılbalıq', 'Krem pendir', 'Tempura', 'Spaysi mayonez'], visual: 'hot-salmon', badges: ['popular'], isBestseller: false, inBuilder: true, isPlaceholder: true },

  // ---------- MAKI ----------
  { id: 'maki-salmon', name: 'Sake Maki', category: 'maki', pieces: 6, price: 5.9, description: 'Klassik qızılbalıq maki.', ingredients: ['Qızılbalıq', 'Düyü', 'Nori'], visual: 'maki', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'maki-cucumber', name: 'Kappa Maki', category: 'maki', pieces: 6, price: 3.9, description: 'Təzə xiyar ilə yüngül maki.', ingredients: ['Xiyar', 'Düyü', 'Nori'], visual: 'maki', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'maki-avocado', name: 'Avokado Maki', category: 'maki', pieces: 6, price: 4.5, description: 'Yumşaq avokado maki.', ingredients: ['Avokado', 'Düyü', 'Nori'], visual: 'maki', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },

  // ---------- TEMPURA ----------
  { id: 'shrimp-tempura', name: 'Krevet Tempura', category: 'tempura', pieces: 5, price: 10.5, description: 'Xırtıldayan tempura xəmirində iri krevetlər.', ingredients: ['Krevet', 'Tempura xəmiri', 'Şirin-turş sous'], visual: 'tempura-shrimp', badges: ['popular'], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'ebi-tempura-roll', name: 'Ebi Tempura Roll', category: 'tempura', pieces: 8, price: 12.9, description: 'Tempura krevet, avokado və spaysi sous.', ingredients: ['Krevet tempura', 'Avokado', 'Spaysi sous'], visual: 'hot-salmon', badges: [], isBestseller: false, inBuilder: true, isPlaceholder: true },

  // ---------- SPECIAL ----------
  { id: 'dragon-roll', name: 'Green Dragon', category: 'special', pieces: 8, price: 14.9, description: 'Avokado örtüklü, ilanbalığı və unagi sousu.', ingredients: ['İlanbalığı', 'Avokado', 'Krem pendir', 'Unagi sousu'], visual: 'dragon', badges: ['new'], isBestseller: false, inBuilder: true, isPlaceholder: true },
  { id: 'banito-signature', name: 'Banito Signature', category: 'special', pieces: 8, price: 16.9, description: 'Restoranın imza rolu — qızılbalıq, krevet və trüf sousu.', ingredients: ['Qızılbalıq', 'Krevet', 'Trüf sousu'], visual: 'philadelphia', badges: ['bestseller'], isBestseller: true, inBuilder: true, isPlaceholder: true },

  // ---------- BURGERS ----------
  { id: 'sushi-burger-salmon', name: 'Sushi Burger Qızılbalıq', category: 'burgers', pieces: 1, price: 9.9, description: 'Düyü "bulka", qızılbalıq, avokado və krem pendir.', ingredients: ['Qızılbalıq', 'Avokado', 'Krem pendir', 'Düyü'], visual: 'burger', badges: ['new'], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'sushi-burger-chicken', name: 'Sushi Burger Toyuq', category: 'burgers', pieces: 1, price: 8.5, description: 'Xırtıldayan toyuq, kahı və spaysi sous.', ingredients: ['Toyuq', 'Kahı', 'Spaysi sous', 'Düyü'], visual: 'burger', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },

  // ---------- DRINKS ----------
  { id: 'coca-cola', name: 'Coca-Cola 0.5 L', category: 'drinks', pieces: 1, price: 2, description: 'Sərin içki.', ingredients: [], visual: 'drink', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'green-tea', name: 'Yaşıl çay (soyuq)', category: 'drinks', pieces: 1, price: 2.5, description: 'Soyuq yaşıl çay.', ingredients: [], visual: 'drink', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'water', name: 'Su 0.5 L', category: 'drinks', pieces: 1, price: 1, description: 'Qazsız su.', ingredients: [], visual: 'drink', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },

  // ---------- EXTRAS (also used as builder add-ons) ----------
  { id: 'extra-soy', name: 'Soya sousu', category: 'extras', pieces: 1, price: 0.5, description: 'Əlavə soya sousu.', ingredients: [], visual: 'soy', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'extra-wasabi', name: 'Vasabi', category: 'extras', pieces: 1, price: 0.5, description: 'Əlavə vasabi.', ingredients: [], visual: 'wasabi', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'extra-ginger', name: 'Zəncəfil', category: 'extras', pieces: 1, price: 0.5, description: 'Marinadlı zəncəfil.', ingredients: [], visual: 'ginger', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },
  { id: 'extra-sauce', name: 'Əlavə sous (spaysi / unagi)', category: 'extras', pieces: 1, price: 1, description: 'Spaysi mayonez və ya unagi sousu.', ingredients: [], visual: 'sauce', badges: [], isBestseller: false, inBuilder: false, isPlaceholder: true },
];

export const defaultProducts: Product[] = raw.map((p, i) => ({
  promoPrice: null,
  imageUrl: null,
  active: true,
  sort: i,
  ...p,
}));

/** Product ids used as add-ons inside the box builder */
export const BUILDER_EXTRAS = ['extra-soy', 'extra-wasabi', 'extra-ginger', 'extra-sauce'] as const;
