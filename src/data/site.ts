/** Editable marketing content. Items with isPlaceholder must be confirmed before launch. */
export const promotions = [
  {
    id: 'first-order',
    title: 'İlk sifarişə 10% endirim',
    text: '20 AZN-dən yuxarı sifarişlərdə BANITO10 kodunu daxil et.',
    code: 'BANITO10',
    jp: '割引',
    isPlaceholder: true,
  },
  {
    id: 'free-delivery',
    title: 'Pulsuz çatdırılma',
    text: 'Həzi Aslanov, Əhmədli, Xalqlar Dostluğu, Neftçilər və digər ərazilərə çatdırılma pulsuzdur.',
    code: null,
    jp: '無料',
    isPlaceholder: false,
  },
];

export const siteConfig = {
  name: 'Sushi Banito',
  phone: '+994519759038',
  phoneDisplay: '+994 51 975 90 38',
  /** shown until the owner's own setting (admin → Ana səhifə) is read; an emptied setting hides the link */
  instagram: '@sushibanito.az',
  /** Minimum order amount in AZN (0 = no minimum) */
  minOrder: 0,
};
