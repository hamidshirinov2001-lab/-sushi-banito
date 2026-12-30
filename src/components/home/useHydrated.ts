import { useSyncExternalStore } from 'react';
const none = () => () => {};
/** false in the static HTML and during hydration: what is kept in this browser (cart, last visit) is shown right after. */
export const useHydrated = () => useSyncExternalStore(none, () => true, () => false);
