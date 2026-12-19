// Full supabase-js client: admin panel only (sign-in, storage uploads). Customer pages use '@/lib/backend'.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL as url, SUPABASE_ANON_KEY as key, isSupabaseConfigured } from './backend';

export { isSupabaseConfigured };

let client: SupabaseClient | null = null;

/** Returns the browser Supabase client, or null when the backend is not configured. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) client = createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

/** public: the resized WebP/AVIF variants shown on the site */
export const PRODUCT_BUCKET = 'product-images';
/** private (admin-only): the untouched originals, never reachable by a public URL */
export const ORIGINALS_BUCKET = 'product-originals';
