'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Session } from '@supabase/supabase-js';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { cx } from '@/lib/format';
import { Logo } from '@/components/ui/Logo';
import { Orders } from './Orders';
import { Products } from './Products';
import { Customers } from './Customers';
import { Analytics } from './Analytics';
import { Delivery, Branches, Promos, ImportDefaults } from './Settings';

const TABS = [
  ['analytics', 'Analitika'],
  ['orders', 'Sifarişlər'],
  ['products', 'Məhsullar'],
  ['customers', 'Müştərilər / CRM'],
  ['delivery', 'Çatdırılma'],
  ['branches', 'Filiallar'],
  ['promos', 'Promo kodlar'],
  ['import', 'Məlumat importu'],
] as const;
type Tab = (typeof TABS)[number][0];

function NotConfigured() {
  return (
    <div className="mx-auto max-w-xl p-8 pt-24">
      <Logo />
      <h1 className="h-display mt-8 text-4xl">Admin panel</h1>
      <p className="mt-4 text-ivory-200">Backend hələ qoşulmayıb. Admin panel, sifariş bazası və CRM üçün Supabase layihəsi tələb olunur.</p>
      <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm text-ivory-400">
        <li>supabase.com-da layihə yaradın</li>
        <li>supabase/schema.sql faylını SQL Editor-da işə salın</li>
        <li>.env.local faylına NEXT_PUBLIC_SUPABASE_URL və NEXT_PUBLIC_SUPABASE_ANON_KEY əlavə edin</li>
        <li>Authentication → Users bölməsində sahibkar hesabı yaradın və onu admins cədvəlinə əlavə edin (README)</li>
      </ol>
      <Link href="/" className="btn-ghost mt-8">← Sayta qayıt</Link>
    </div>
  );
}

function Login({ onError }: { onError?: string | null }) {
  const sb = getSupabase()!;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(onError ?? null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr('E-poçt və ya şifrə yanlışdır');
  };
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-ivory/10 bg-ink-800 p-8">
        <Logo />
        <h1 className="font-display text-3xl">Admin giriş</h1>
        <div><label className="label" htmlFor="em">E-poçt</label><input id="em" type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div><label className="label" htmlFor="pw">Şifrə</label><input id="pw" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        {err && <p className="text-sm text-shu">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : 'Daxil ol'}</button>
      </form>
    </div>
  );
}

export function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('orders');
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const sb = getSupabase();

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  useEffect(() => {
    if (!sb || !session) return;
    setIsAdmin(null);
    sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle().then(({ data }) => setIsAdmin(Boolean(data)));
    sb.from('branches').select('id,name').then(({ data }) => setBranches(data ?? []));
  }, [sb, session]);

  if (!isSupabaseConfigured || !sb) return <NotConfigured />;
  if (session === undefined) return <div className="grid min-h-screen place-items-center"><div className="shimmer h-20 w-60 rounded-2xl" /></div>;
  if (!session) return <Login />;
  if (isAdmin === null) return <div className="grid min-h-screen place-items-center text-ivory-400">Yoxlanılır…</div>;
  if (!isAdmin)
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <p className="font-display text-3xl">Giriş icazəsi yoxdur</p>
          <p className="mt-2 text-sm text-ivory-400">{session.user.email} admin deyil. README-dəki SQL ilə admins cədvəlinə əlavə edin.</p>
          <button className="btn-ghost mt-6" onClick={() => sb.auth.signOut()}>Çıxış</button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-ivory/5 bg-ink-900 p-4 md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r md:p-6">
        <div className="flex items-center justify-between md:block">
          <Link href="/"><Logo /></Link>
          <button className="text-xs text-ivory-400 md:hidden" onClick={() => sb.auth.signOut()}>Çıxış</button>
        </div>
        <nav className="no-scrollbar mt-4 flex gap-1 overflow-x-auto md:mt-10 md:flex-col">
          {TABS.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={cx('whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-sm transition', tab === k ? 'bg-sushi text-ink' : 'text-ivory-200 hover:bg-ivory/5')}>{l}</button>
          ))}
        </nav>
        <div className="mt-10 hidden text-xs text-ivory-400 md:block">
          <p className="truncate">{session.user.email}</p>
          <button className="mt-2 underline" onClick={() => sb.auth.signOut()}>Çıxış</button>
        </div>
      </aside>
      <main className="space-y-6 p-4 md:p-8">
        <h1 className="h-display text-3xl md:text-4xl">{TABS.find((t) => t[0] === tab)?.[1]}</h1>
        {tab === 'analytics' && <Analytics sb={sb} branches={branches} />}
        {tab === 'orders' && <Orders sb={sb} branches={branches} />}
        {tab === 'products' && <Products sb={sb} />}
        {tab === 'customers' && <Customers sb={sb} />}
        {tab === 'delivery' && <Delivery sb={sb} />}
        {tab === 'branches' && <Branches sb={sb} />}
        {tab === 'promos' && <Promos sb={sb} />}
        {tab === 'import' && <ImportDefaults sb={sb} />}
      </main>
    </div>
  );
}
