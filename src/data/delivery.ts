import type { DeliveryZone, Branch, PromoCode } from '@/lib/types';

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/ə/g, 'e').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ğ/g, 'g')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const free = ['Həzi Aslanov', 'Əhmədli', 'Xalqlar Dostluğu', 'Neftçilər', 'Qara Qarayev', 'Köhnə Günəşli', 'Naxımov', 'Gəncə prospekti', 'Naxçıvanski'];
const three = ['NZS', 'Babək', 'Keşlə', 'UPD', 'Zığ', 'Yeni Günəşli', 'Qaraçuxur', 'Razın', 'Koroğlu', 'Xətai', 'Ağ Şəhər', 'Dərnəgül', 'Heydər Əliyev prospekti'];
const other: [string, number][] = [
  ['Hövsan', 5], ['Köhnə Suraxanı', 5], ['Yeni Suraxanı', 7], ['Bülbülə', 3], ['Əmircan', 4], ['Ramana', 8],
  ['Sabunçu', 3], ['Zabrat 1', 4], ['Zabrat 2', 6], ['Balaxanı', 5], ['Məhəmmədli', 8], ['Binə', 7],
  ['Mərdəkan', 8], ['Buzovna', 10], ['Bilgəh', 10], ['Nardaran', 12],
];

/** Default delivery zones (editable in admin → Çatdırılma) */
export const defaultZones: DeliveryZone[] = [
  ...free.map((n) => ({ name: n, fee: 0 })),
  ...three.map((n) => ({ name: n, fee: 3 })),
  ...other.map(([n, f]) => ({ name: n, fee: f })),
].map((z, i) => ({ id: slug(z.name), name: z.name, fee: z.fee, active: true, sort: i }));

/** Branch details marked isPlaceholder must be confirmed (address, hours) */
export const defaultBranches: Branch[] = [
  {
    id: 'hezi-aslanov',
    name: 'Sushi Banito – Həzi Aslanov',
    address: 'Həzi Aslanov qəsəbəsi, Bakı (dəqiq ünvan əlavə edilməlidir)',
    phone: '+994 51 975 90 38',
    whatsapp: '994519759038',
    hours: '11:00 – 23:00 (təsdiqlənməlidir)',
    coverage: 'Xətai, Əhmədli, Həzi Aslanov, Günəşli, Suraxanı və Abşeron qəsəbələri',
    zoneIds: 'all',
    available: true,
    isPlaceholder: true,
  },
  {
    id: 'yasamal',
    name: 'Sushi Banito – Yasamal',
    address: 'Yasamal rayonu, Bakı (dəqiq ünvan əlavə edilməlidir)',
    phone: '+994 51 975 90 38',
    whatsapp: '994519759038',
    hours: '11:00 – 23:00 (təsdiqlənməlidir)',
    coverage: 'Yasamal, Nəsimi, Nərimanov və mərkəz (təsdiqlənməlidir)',
    zoneIds: 'all',
    available: true,
    isPlaceholder: true,
  },
];

/** Example promo code – change or delete in admin → Promo kodlar */
export const defaultPromos: PromoCode[] = [
  { code: 'BANITO10', type: 'percent', value: 10, minOrder: 20, active: true, expiresAt: null, firstOrderOnly: true },
];
