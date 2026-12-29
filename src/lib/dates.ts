/* Dates and times as the restaurant reads them: Baku time and Azerbaijani month names, whatever the time zone and language
 * of the device. Many browsers have no Azerbaijani date words ("12 30" instead of "30 dekabr"), so they are written here. */
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baku', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
type When = string | number | Date;
const read = (w: When) => Object.fromEntries(parts.formatToParts(new Date(w)).map((p) => [p.type, p.value])) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', string>;

/** 30.12.2026 00:10 */
export const fmtDate = (w: When) => ((d) => `${d.day}.${d.month}.${d.year} ${d.hour}:${d.minute}`)(read(w));
/** 30 dekabr 00:10 */
export const fmtDay = (w: When) => ((d) => `${Number(d.day)} ${MONTHS[Number(d.month) - 1]} ${d.hour}:${d.minute}`)(read(w));
/** 00:10 */
export const fmtTime = (w: When) => ((d) => `${d.hour}:${d.minute}`)(read(w));
/** 00:10:05 */
export const fmtClock = (w: When) => ((d) => `${d.hour}:${d.minute}:${d.second}`)(read(w));
