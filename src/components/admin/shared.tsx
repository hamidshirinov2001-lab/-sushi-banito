'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cx } from '@/lib/format';

export type SB = SupabaseClient;

export const STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: 'Yeni', cls: 'bg-sushi text-ink' },
  confirmed: { label: 'Filiala göndərildi', cls: 'bg-sky-400/20 text-sky-300' },
  preparing: { label: 'Hazırlanır', cls: 'bg-amber-400/20 text-amber-300' },
  ready: { label: 'Hazırdır', cls: 'bg-teal-400/20 text-teal-300' },
  on_the_way: { label: 'Yoldadır', cls: 'bg-violet-400/20 text-violet-300' },
  completed: { label: 'Tamamlandı', cls: 'bg-emerald-400/20 text-emerald-300' },
  cancelled: { label: 'Ləğv edildi', cls: 'bg-shu/25 text-red-300' },
};

export function useQuery<T>(fn: () => Promise<{ data: T | null; error: any }>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const run = useCallback(async () => {
    setLoading(true);
    const r = await fn();
    if (r.error) setError(r.error.message ?? String(r.error));
    else {
      setError(null);
      setData(r.data);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    run();
  }, [run]);
  return { data, error, loading, reload: run, setData };
}

export function Panel({ title, actions, children, className }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-3xl border border-ivory/[0.07] bg-ink-800/80 p-5 md:p-6', className)}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-2xl">{title}</h2>}
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-ivory/[0.07] bg-ink-800/80 p-5">
      <p className="text-xs uppercase tracking-wider text-ivory-400">{label}</p>
      <p className="mt-2 font-display text-3xl">{value}</p>
      {sub && <p className="mt-1 text-xs text-ivory-400">{sub}</p>}
    </div>
  );
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="mb-4 rounded-xl bg-shu/15 p-3 text-sm text-red-200">Xəta: {error}</p>;
}

export function Bars({ data, height = 180, format = (n: number) => n.toFixed(0) }: { data: { label: string; value: number }[]; height?: number; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="py-10 text-center text-sm text-ivory-400">Bu dövr üçün məlumat yoxdur</p>;
  return (
    <div className="flex items-end gap-1.5 overflow-x-auto pb-1" style={{ height: height + 40 }}>
      {data.map((d) => (
        <div key={d.label} className="group flex min-w-[28px] flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-[10px] text-ivory-400 opacity-0 transition group-hover:opacity-100">{format(d.value)}</span>
          <div className="w-full rounded-t-md bg-gradient-to-t from-sushi/50 to-sushi transition-all" style={{ height: Math.max(2, (d.value / max) * height) }} title={`${d.label}: ${format(d.value)}`} />
          <span className="whitespace-nowrap text-[10px] text-ivory-400">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export const toCSV = (rows: Record<string, any>[]) => {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
};

export const download = (name: string, text: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  a.click();
};

/** the calendar day in Baku ("YYYY-MM-DD"), also between midnight and 04:00, when the UTC day is still the one before */
export const isoDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Baku', year: 'numeric', month: '2-digit', day: '2-digit' });
export const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
