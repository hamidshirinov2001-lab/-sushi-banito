'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Session } from '@supabase/supabase-js';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { cx } from '@/lib/format';
import { Logo } from '@/components/ui/Logo';
import { Orders } from './Orders';
import { Products } from './Products';
import { Cakes } from './Cakes';
import { HomePage } from './HomePage';
import { Customers } from './Customers';
import { Analytics } from './Analytics';
import { Delivery, Branches, Promos, ImportDefaults } from './Settings';

const TABS = [
  ['analytics', 'Analitika'],
  ['orders', 'Sifarişlər'],
  ['cakes', 'Sushi tortları'],
  ['home', 'Ana səhifə'],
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
  const [info, setInfo] = useState<string | null>(null);
  // local brute-force brake on top of Supabase's server-side auth rate limits
  const lockKey = 'banito-admin-lock';
  const lockedFor = () => {
    try {
      const v = JSON.parse(localStorage.getItem(lockKey) || '{"n":0,"until":0}');
      return Math.max(0, Math.ceil((v.until - Date.now()) / 1000));
    } catch {
      return 0;
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const wait = lockedFor();
    if (wait) return setErr(`Çox səhv cəhd. ${wait} saniyə sonra yenidən yoxlayın.`);
    setBusy(true);
    setInfo(null);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!error) {
      localStorage.removeItem(lockKey);
      return;
    }
    let n = 0;
    try {
      n = (JSON.parse(localStorage.getItem(lockKey) || '{"n":0}').n || 0) + 1;
    } catch {}
    localStorage.setItem(lockKey, JSON.stringify(n >= 5 ? { n: 0, until: Date.now() + 120_000 } : { n, until: 0 }));
    setErr(/rate|too many/i.test(error.message) ? 'Çox cəhd edildi. Bir az sonra yenidən yoxlayın.' : 'E-poçt və ya şifrə yanlışdır');
  };
  const reset = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Şifrəni bərpa etmək üçün əvvəlcə e-poçtu yazın');
    setBusy(true);
    await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/admin` });
    setBusy(false);
    setErr(null);
    setInfo('Əgər bu e-poçt qeydiyyatdadırsa, şifrə bərpası linki göndərildi.');
  };
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-ivory/10 bg-ink-800 p-8">
        <Logo />
        <h1 className="font-display text-3xl">Admin giriş</h1>
        <div><label className="label" htmlFor="em">E-poçt</label><input id="em" type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div><label className="label" htmlFor="pw">Şifrə</label><input id="pw" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
        {info && <p role="status" className="text-sm text-leaf">{info}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : 'Daxil ol'}</button>
        <button type="button" className="w-full text-center text-sm text-ivory-400 underline-offset-4 hover:underline" onClick={reset} disabled={busy}>Şifrəni unutmusunuz?</button>
      </form>
    </div>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const sb = getSupabase()!;
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 10) return setErr('Şifrə ən azı 10 simvol olmalıdır');
    if (pw !== pw2) return setErr('Şifrələr eyni deyil');
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr('Şifrə yenilənmədi. Linki yenidən istəyin.');
    onDone();
  };
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <form onSubmit={save} className="w-full max-w-sm space-y-4 rounded-3xl border border-ivory/10 bg-ink-800 p-8">
        <h1 className="font-display text-3xl">Yeni şifrə</h1>
        <div><label className="label" htmlFor="np1">Yeni şifrə</label><input id="np1" type="password" autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
        <div><label className="label" htmlFor="np2">Təkrar</label><input id="np2" type="password" autoComplete="new-password" className="input" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></div>
        {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : 'Yadda saxla'}</button>
      </form>
    </div>
  );
}

export function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('orders');
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [recovery, setRecovery] = useState(false);
  const sb = getSupabase();

  // sign out automatically after 30 minutes without activity
  useEffect(() => {
    if (!sb || !session) return;
    let last = Date.now();
    const bump = () => { last = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => { if (Date.now() - last > 30 * 60_000) sb.auth.signOut(); }, 30_000);
    return () => { clearInterval(t); evs.forEach((e) => window.removeEventListener(e, bump)); };
  }, [sb, session]);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((e, s) => {
      setSession(s);
      if (e === 'PASSWORD_RECOVERY') setRecovery(true);
    });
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
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />;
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
    <div className="min-h-screen md:grid md:grid-cols-[240px_minmax(0,1fr)]">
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
        {tab === 'cakes' && <Cakes sb={sb} branches={branches} />}
        {tab === 'home' && <HomePage sb={sb} />}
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
