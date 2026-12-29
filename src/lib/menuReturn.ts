/* Where the visitor left the menu (category, search, filters, position), for this browser tab only.
 * The filters themselves live in the address (/menu/?cat=…), so refresh and the browser's Back button keep them too. */
const KEY = 'banito-menu-place';
interface Place { url: string; y: number }

let resume = false;
let popAt = 0;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => (popAt = Date.now()));

export const saveMenuPlace = (p: Place) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
};
export const menuPlace = (): Place | null => {
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return p && typeof p.url === 'string' && p.url.startsWith('/menu') && Number.isFinite(p.y) ? p : null;
  } catch {
    return null;
  }
};
/** the next menu page opens where the last one was left */
export const resumeMenu = () => (resume = true);
/** The position to return to, when this menu page was opened by "Menyuya qayıt" or by Back/Forward; otherwise null (start at the top). */
export function takeMenuPosition(): number | null {
  const back = resume || Date.now() - popAt < 3000;
  resume = false;
  const p = menuPlace();
  return back && p && p.url === location.pathname + location.search ? p.y : null;
}
