/* One place for branch opening hours. The same rule runs on the server (branch_is_open in the database),
 * which has the last word when an order is placed. Times are Baku time ("HH:MM"), whatever the visitor's clock zone. */
import { useEffect, useState } from 'react';
import { isUnsettled, NOTE } from './settled';
import type { Branch } from './types';

type Hours = Pick<Branch, 'openTime' | 'closeTime'>;
const hm = (s: string) => s.slice(0, 5);
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baku', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const bakuMinutes = (at: Date) => minutes(clock.format(at));

/** The opening minute is open, the closing minute is closed. close < open: works past midnight. Equal: 24 hours.
 * Hours the owner has not confirmed yet are empty: no time limit, as before. */
export function isOpenAt(b: Hours, at: Date): boolean {
  if (!b.openTime || !b.closeTime) return true;
  const o = minutes(b.openTime);
  const c = minutes(b.closeTime);
  const t = bakuMinutes(at);
  if (o === c) return true;
  return o < c ? t >= o && t < c : t >= o || t < c;
}

/** the address without the note: the district itself is right */
export const publicAddress = (s: string) => s.replace(NOTE, '').trim();
/** a list that still has to be confirmed is not shown as a fact */
export const publicCoverage = (s: string) => (isUnsettled(s) ? '' : s.trim());

export const hoursKnown = (b: Branch) => Boolean(b.openTime && b.closeTime) || Boolean(b.hours.trim() && !isUnsettled(b.hours));
export const hoursLabel = (b: Branch) => (b.openTime && b.closeTime ? `${hm(b.openTime)} – ${hm(b.closeTime)}` : hoursKnown(b) ? b.hours : 'İş saatını zəng edib dəqiqləşdirin');
/** without confirmed hours the site can only say that it takes orders */
export const openLabel = (b: Branch) => (b.openTime && b.closeTime ? '● Açıqdır' : '● Sifariş qəbul edir');

/** 'off' = switched off in the admin panel, 'closed' = outside opening hours */
export function branchStatus(b: Branch, at: Date | null): 'open' | 'closed' | 'off' {
  if (!b.available) return 'off';
  return at && !isOpenAt(b, at) ? 'closed' : 'open';
}

export const closedNote = (b: Branch) => `İndi bağlıdır · açılış ${hm(b.openTime || '')}`;

/** The current time, refreshed twice a minute; null in the static HTML so that hydration matches. */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const i = setInterval(tick, 30_000);
    return () => clearInterval(i);
  }, []);
  return now;
}
