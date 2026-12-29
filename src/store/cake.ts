'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isSupabaseConfigured, rpc } from '@/lib/backend';
import { emptyDesign, type CakeConfig, type CakeDesign } from '@/lib/cake';

interface CakeState {
  /** the owner's settings; null until read. While they are missing or switched off, the site shows no cake offer. */
  config: CakeConfig | null;
  loaded: boolean;
  load: (force?: boolean) => Promise<void>;
  /** the design being made in the builder: survives a reload */
  draft: CakeDesign;
  step: number;
  /** cart line being edited, if any */
  editing: string | null;
  setDraft: (d: Partial<CakeDesign>) => void;
  setStep: (n: number) => void;
  edit: (key: string, d: CakeDesign) => void;
  reset: () => void;
}

let readAt = 0;
let running: Promise<void> | null = null;

export const useCake = create<CakeState>()(
  persist(
    (set) => ({
      config: null,
      loaded: false,
      load: async (force) => {
        if (!isSupabaseConfigured) return set({ loaded: true });
        if (running) return running;
        if (!force && Date.now() - readAt < 60_000) return;
        running = rpc<CakeConfig>('cake_config', {})
          .then(({ data, error }) => {
            if (error) {
              // not installed in the database, or no answer: keep what is known, offer nothing new
              if (!error.network) set({ config: null });
              return;
            }
            readAt = Date.now();
            set({ config: data && Array.isArray(data.types) ? data : null });
          })
          .finally(() => {
            running = null;
            set({ loaded: true });
          });
        return running;
      },
      draft: emptyDesign(),
      step: 1,
      editing: null,
      setDraft: (d) => set((s) => ({ draft: { ...s.draft, ...d } })),
      setStep: (step) => set({ step }),
      edit: (key, d) => set({ editing: key, draft: d, step: 5 }),
      reset: () => set({ draft: emptyDesign(), step: 1, editing: null }),
    }),
    { name: 'banito-cake-v1', partialize: (s) => ({ config: s.config, draft: s.draft, step: s.step, editing: s.editing }) }
  )
);
