import { az, type Dict } from './az';

export const locales = { az } satisfies Record<string, Dict>;
export type Locale = keyof typeof locales;
export const defaultLocale: Locale = 'az';

/** Active dictionary. When ru/en are added, switch based on a cookie or route segment. */
export const dict: Dict = locales[defaultLocale];
export const useT = () => dict;
