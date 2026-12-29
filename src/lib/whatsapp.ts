import type { CheckoutForm, DeliveryZone, Branch } from './types';

export const PAYMENT_LABEL = { cash: 'Nağd', card: 'Kartla (kuryerə)', online: 'Onlayn köçürmə' } as const;
import { piecesText, type LineView, type Totals } from './pricing';
import { moneyText, WHATSAPP_NUMBER } from './format';

export function buildOrderMessage(opts: {
  form: CheckoutForm;
  phone: string;
  zone: DeliveryZone | null;
  branch: Branch | null;
  lines: LineView[];
  totals: Totals;
  promoCode?: string | null;
  orderNumber?: number | string | null;
}): string {
  const { form, phone, zone, branch, lines, totals, promoCode, orderNumber } = opts;
  const L: string[] = [];
  L.push(`🍣 *SUSHİ BANİTO — YENİ SİFARİŞ*${orderNumber ? ` №${orderNumber}` : ''}`);
  L.push('');
  L.push(`👤 *Ad:* ${form.name.trim()}`);
  L.push(`📞 *Telefon:* ${phone}`);
  L.push(`📍 *Ünvan:* ${form.address.trim()}${form.apartment.trim() ? `, ${form.apartment.trim()}` : ''}`);
  if (zone) L.push(`🗺 *Ərazi:* ${zone.name}`);
  if (branch) L.push(`🏠 *Filial:* ${branch.name}`);
  L.push(`💳 *Ödəniş:* ${PAYMENT_LABEL[form.payment] ?? form.payment}`);
  L.push('');
  L.push('*Sifariş:*');
  lines.forEach((l, i) => {
    L.push(`${i + 1}. ${l.title} × ${l.qty}${l.pieces ? ` — ${l.pieces * l.qty} əd.` : ''} — ${moneyText(l.total)}`);
    if (l.details) l.details.forEach((d) => L.push(`    • ${d.name} × ${d.qty}${d.pieces ? ` (${d.pieces} əd.)` : ''}`));
    if (l.extra) l.extra.forEach((x) => L.push(`    • ${x.label}: ${x.value.replace('₼', 'AZN')}`));
  });
  L.push('');
  if (totals.pieces > 0) L.push(`🔢 *Cəmi parça:* ${piecesText(totals.pieces, totals.uncounted)}`);
  L.push(`🧾 *Məhsullar:* ${moneyText(totals.subtotal)}`);
  if (totals.discount > 0) L.push(`🏷 *Endirim${promoCode ? ` (${promoCode})` : ''}:* −${moneyText(totals.discount)}`);
  L.push(`🚚 *Çatdırılma:* ${totals.delivery === 0 ? 'Pulsuz' : moneyText(totals.delivery)}`);
  L.push(`💰 *YEKUN:* ${moneyText(totals.total)}`);
  if (form.notes.trim()) {
    L.push('');
    L.push(`📝 *Qeyd:* ${form.notes.trim()}`);
  }
  return L.join('\n');
}

export const whatsappUrl = (text: string, number = WHATSAPP_NUMBER) =>
  // api.whatsapp.com keeps emojis intact (wa.me's redirect corrupts 4-byte characters)
  `https://api.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(text)}`;
