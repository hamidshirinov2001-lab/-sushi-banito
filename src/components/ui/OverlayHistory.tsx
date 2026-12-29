'use client';
import { useEffect } from 'react';
import { useUI } from '@/store/ui';
import { useCart } from '@/store/cart';

/* The cart, the product details and the box summary cover the page, so on a phone "Back" is expected to close them, not to leave
 * the page. Each one gets its own history entry: Back closes it, Forward (or Back from checkout) opens it again. */
type Mark = { ov: 'cart' | 'qv' | 'box'; id?: string } | null;
type UI = ReturnType<typeof useUI.getState>;
const markOf = (s: UI): Mark => (s.cartOpen ? { ov: 'cart' } : s.quickView ? { ov: 'qv', id: s.quickView } : s.boxSheet ? { ov: 'box' } : null);
const same = (a: Mark, b: Mark) => a?.ov === b?.ov && a?.id === b?.id;

let leaving = false;
/** Call before a link inside an overlay is followed: it closes, and its history entry stays so that Back returns to it. */
export function leaveOverlay() {
  if (!markOf(useUI.getState())) return;
  leaving = true;
  useUI.setState({ cartOpen: false, quickView: null, boxSheet: false });
  leaving = false;
}

export function OverlayHistory() {
  useEffect(() => {
    let applying = false;
    let closing = false; // history.back() was asked for and has not arrived yet
    const here = (): Mark => (window.history.state?.ov ? { ov: window.history.state.ov, id: window.history.state.id } : null);
    const add = (m: Mark) => window.history[here() ? 'replaceState' : 'pushState']({ ...m }, '');

    const follow = () => {
      if (closing) {
        closing = false;
        // something was opened again before the step back arrived
        const open = markOf(useUI.getState());
        if (open) return add(open);
      }
      const m = here();
      const empty = m?.ov === 'cart' && !useCart.getState().lines.length;
      if (empty) window.history.replaceState({}, '');
      applying = true;
      useUI.setState({ cartOpen: m?.ov === 'cart' && !empty, quickView: (m?.ov === 'qv' && m.id) || null, boxSheet: m?.ov === 'box' });
      applying = false;
    };
    // a refresh opens the page itself, as before; coming back from another site takes up what was open
    const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    if (how === 'back_forward') follow();
    else if (here()) window.history.replaceState({}, '');
    window.addEventListener('popstate', follow);

    const stop = useUI.subscribe((s, p) => {
      const now = markOf(s);
      if (applying || leaving || same(now, markOf(p))) return;
      if (now) {
        if (!closing) add(now);
      } else if (here() && !closing) {
        closing = true;
        window.history.back();
      }
    });
    return () => {
      window.removeEventListener('popstate', follow);
      stop();
    };
  }, []);
  return null;
}
