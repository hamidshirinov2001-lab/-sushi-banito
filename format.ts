export const money = (n: number) => `${(Math.round(n * 100) / 100).toFixed(2)} ₼`;
export const moneyText = (n: number) => `${(Math.round(n * 100) / 100).toFixed(2)} AZN`;

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://banitosushi.az';
export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '994519759038').replace(/\D/g, '');
export const SHOW_PLACEHOLDER_BADGES = process.env.NEXT_PUBLIC_SHOW_PLACEHOLDER_BADGES !== 'false';

/** Normalises Azerbaijani phone numbers. Accepts 051..., 51..., +99451... */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, '');
  let n = d;
  if (n.startsWith('994')) n = n.slice(3);
  if (n.startsWith('0')) n = n.slice(1);
  if (!/^(10|50|51|55|60|70|77|99|12)\d{7}$/.test(n)) return null;
  return `+994${n}`;
}

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const fmtDate = (s: string | Date) =>
  new Date(s).toLocaleString('az-AZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
