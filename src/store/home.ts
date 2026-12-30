'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isSupabaseConfigured, rpc } from '@/lib/backend';
import { siteConfig } from '@/data/site';
import type { ImageMeta } from '@/lib/productImages';

export interface Banner {
  id: string;
  title: string;
  text: string;
  button: string;
  href: string;
  imageUrl: string | null;
  imageMeta: ImageMeta | null;
  active?: boolean;
}
export interface HomePromo { code: string; type: 'percent' | 'fixed'; value: number; min_order: number; first_order_only: boolean; expires_at?: string | null }
export interface HomeConfig { banners: Banner[]; instagram: string; promo: HomePromo | null }

/** Only an address inside this site or a full https address: anything else typed in the admin panel leads to the menu. */
export const safeHref = (s: string) => (/^\/(?!\/)/.test(s) || /^https:\/\/[^\s]+$/.test(s) ? s : '/menu/');
/** "@name", "name" or a full address → the profile's address; empty when it is none of them */
export const instagramUrl = (s: string) => {
  const m = /^(?:https?:\/\/(?:www\.)?instagram\.com\/|@)?([a-z0-9._]{2,30})\/?(?:\?.*)?$/i.exec(s.trim());
  return m ? { url: `https://www.instagram.com/${m[1]}/`, name: `@${m[1]}` } : null;
};

interface HomeState {
  /** null = never read, or the database does not know this function yet: the page shows no banner */
  config: HomeConfig | null;
  load: () => Promise<void>;
}
let readAt = 0;

/** What the owner manages for the homepage. Kept in the browser, so a returning visitor sees it at once. */
export const useHome = create<HomeState>()(
  persist(
    (set) => ({
      config: null,
      load: async () => {
        if (!isSupabaseConfigured || Date.now() - readAt < 60_000) return;
        const { data, error } = await rpc<HomeConfig>('home_config', {});
        if (error?.network) return; // keep what is known
        readAt = Date.now();
        set({ config: !error && data && Array.isArray(data.banners) ? data : null });
      },
    }),
    { name: 'banito-home-v1' },
  ),
);

const handles = new Map<string, ReturnType<typeof instagramUrl>>();
/** the Instagram link to show, as a stable object; null = none */
export const useInstagram = () => {
  const own = useHome((s) => s.config?.instagram);
  const text = own ?? siteConfig.instagram;
  if (!handles.has(text)) handles.set(text, text.trim() ? instagramUrl(text) : null);
  return handles.get(text)!;
};
