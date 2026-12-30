'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { uploadProductPhoto, MAX_ORIGINAL_BYTES } from '@/lib/productImages';
import { photoCopy } from '@/lib/photoCopies';
import { PRODUCT_BUCKET, ORIGINALS_BUCKET } from '@/lib/supabase';
import { hasPhoto } from '@/components/ui/ProductImage';
import { productFromRow } from '@/lib/mappers';
import { isDiscounted } from '@/lib/menu';
import { categoryById } from '@/data/categories';
import { instagramUrl, safeHref, type Banner } from '@/store/home';
import { money, cx } from '@/lib/format';
import type { Product } from '@/lib/types';
import { ErrorNote, Panel, useQuery, type SB } from './shared';

interface Saved { banners: Banner[]; instagram: string; promo: string }
const EMPTY: Saved = { banners: [], instagram: '', promo: '' };
const LINKS: [string, string][] = [['/menu/', 'Bütün menyu'], ['/menu/?cat=sets', 'Setlər'], ['/menu/?cat=rolls', 'Rollar'], ['/menu/?cat=hot-rolls', 'İsti rollar'], ['/menu/?cat=burgers', 'Sushi burger'], ['/menu/?only=offers', 'Endirimli məhsullar'], ['/builder/', 'Qutu qur'], ['/sushi-cake/', 'Sushi tort']];
const NOTE = 'mt-1 text-xs text-ivory-400';

/** datetime-local is typed and shown in Baku time, whatever the computer's own zone is */
const toBaku = (iso?: string | null) => (iso ? new Date(Date.parse(iso) + 4 * 3600_000).toISOString().slice(0, 16) : '');
const fromBaku = (s: string) => (s ? new Date(`${s}:00+04:00`).toISOString() : null);

function BannerForm({ b, photos, onChange, onRemove, onMove, first, last, sb }: { b: Banner; photos: Product[]; onChange: (b: Banner) => void; onRemove: () => void; onMove: (d: number) => void; first: boolean; last: boolean; sb: SB }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const set = (part: Partial<Banner>) => onChange({ ...b, ...part });
  const preview = b.imageMeta ? `${b.imageMeta.base}w${b.imageMeta.widths[0]}.webp` : b.imageUrl;
  const known = LINKS.some(([h]) => h === b.href);
  const upload = async (file: File) => {
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return setErr('Yalnız JPG, PNG, WebP və ya AVIF şəkil yükləyin');
    if (file.size > MAX_ORIGINAL_BYTES) return setErr('Şəkil çox böyükdür (maks. 20 MB)');
    setErr(null);
    setBusy('Yüklənir…');
    try {
      const { imageUrl, meta } = await uploadProductPhoto(sb, PRODUCT_BUCKET, ORIGINALS_BUCKET, 'home-banner', file, setBusy);
      set({ imageUrl, imageMeta: meta });
    } catch {
      setErr('Şəkil yüklənmədi. İnternet bağlantısını yoxlayıb yenidən cəhd edin.');
    } finally {
      setBusy(null);
    }
  };
  const id = `b-${b.id}`;
  return (
    <div className="rounded-2xl border border-ivory/10 p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-[#F67626]" checked={Boolean(b.active)} onChange={(e) => set({ active: e.target.checked })} />{b.active ? 'Aktivdir: saytda görünür' : 'Söndürülüb: saytda görünmür'}</label>
        <div className="flex gap-1.5">
          <button type="button" disabled={first} aria-label="Yuxarı" className="h-11 w-11 rounded-full border border-ivory/15 disabled:opacity-30" onClick={() => onMove(-1)}>↑</button>
          <button type="button" disabled={last} aria-label="Aşağı" className="h-11 w-11 rounded-full border border-ivory/15 disabled:opacity-30" onClick={() => onMove(1)}>↓</button>
          <button type="button" className="min-h-[44px] px-3 text-sm text-red-300" onClick={() => confirm('Banner siyahıdan silinsin?') && onRemove()}>Sil</button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label className="label" htmlFor={`${id}-t`}>Başlıq</label><input id={`${id}-t`} className="input" maxLength={80} value={b.title} onChange={(e) => set({ title: e.target.value })} /></div>
        <div><label className="label" htmlFor={`${id}-b`}>Düymə mətni</label><input id={`${id}-b`} className="input" maxLength={30} value={b.button} placeholder="Boş qalsa, düymə görünmür" onChange={(e) => set({ button: e.target.value })} /></div>
        <div className="md:col-span-2"><label className="label" htmlFor={`${id}-x`}>Açıqlama</label><textarea id={`${id}-x`} rows={2} maxLength={240} className="input" value={b.text} onChange={(e) => set({ text: e.target.value })} /></div>
        <div>
          <label className="label" htmlFor={`${id}-h`}>Keçid ünvanı</label>
          <select id={`${id}-h`} className="input" value={known ? b.href : 'other'} onChange={(e) => set({ href: e.target.value === 'other' ? 'https://' : e.target.value })}>
            {LINKS.map(([h, l]) => <option key={h} value={h}>{l}</option>)}
            <option value="other">Başqa ünvan…</option>
          </select>
          {!known && <input className="input mt-2" aria-label="Başqa ünvan" value={b.href} placeholder="https://…" onChange={(e) => set({ href: e.target.value.trim() })} />}
          {!known && safeHref(b.href) !== b.href && <p className="mt-1 text-xs text-red-300">Ünvan https:// və ya / ilə başlamalıdır</p>}
        </div>
        <div>
          <label className="label" htmlFor={`${id}-p`}>Şəkil</label>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview && <img src={preview} alt="" className="h-14 w-20 rounded-xl object-cover" />}
            <select id={`${id}-p`} className="input min-w-0 flex-1" value="" onChange={(e) => { const p = photos.find((x) => x.id === e.target.value); if (p) set({ imageUrl: p.imageUrl ?? null, imageMeta: p.imageMeta ?? photoCopy(p.imageUrl) }); }}>
              <option value="">Məhsul fotosundan seç…</option>
              {photos.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="Şəkil yüklə" disabled={Boolean(busy)} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            {preview && <button type="button" className="min-h-[36px] text-red-300" onClick={() => set({ imageUrl: null, imageMeta: null })}>Şəkli çıxar</button>}
            {busy && <span role="status" className="text-ivory-400">{busy}</span>}
          </div>
          {err && <p role="alert" className="mt-1 text-xs text-red-300">{err}</p>}
        </div>
      </div>
    </div>
  );
}

function Discounts({ products, hasUntil, onSave }: { products: Product[]; hasUntil: boolean; onSave: (id: string, set: Record<string, unknown>) => Promise<string | null> }) {
  const [id, setId] = useState('');
  const [price, setPrice] = useState('');
  const [until, setUntil] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const p = products.find((x) => x.id === id);
  const n = Number(price.replace(',', '.'));
  const problem = !p ? 'Məhsul seçin' : !(n > 0) ? 'Endirimli qiyməti yazın' : n >= p.price ? `Endirimli qiymət ${money(p.price)}-dən az olmalıdır` : until && Date.parse(fromBaku(until)!) <= Date.now() ? 'Bitmə vaxtı gələcəkdə olmalıdır' : null;
  const rows = products.filter((x) => x.promoPrice != null && x.promoPrice > 0);
  const put = async (pid: string, set: Record<string, unknown>) => {
    setBusy(true);
    const e = await onSave(pid, set);
    setBusy(false);
    setMsg(e ? `Xəta: ${e}` : 'Yadda saxlanıldı');
    return !e;
  };
  return (
    <Panel title={`Endirimlər (${products.filter(isDiscounted).length})`}>
      <p className="mb-4 text-sm text-ivory-400">Aktiv endirimlər ana səhifədə “Xüsusi təkliflər” bölməsində görünür. Endirim yoxdursa, bölmə də yoxdur. Buradakı qiymət müştəridən alınan həqiqi qiymətdir.</p>
      {rows.length > 0 && (
        <ul className="mb-5 divide-y divide-ivory/10 border-y border-ivory/10">
          {rows.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span><strong>{x.name}</strong><span className="ml-2 text-ivory-400"><s>{money(x.price)}</s> → {money(x.promoPrice!)}{x.promoUntil && ` · ${toBaku(x.promoUntil).replace('T', ' ')}-dək`}</span>
                {!isDiscounted(x) && <span className="ml-2 text-red-300">{x.promoPrice! >= x.price ? 'endirim deyil, bölmədə görünmür' : 'vaxtı bitib, adi qiymət işləyir'}</span>}</span>
              <button type="button" disabled={busy} className="min-h-[44px] rounded-full border border-ivory/20 px-4" onClick={() => put(x.id, { promo_price: null, ...(hasUntil ? { promo_until: null } : {}) })}>Endirimi götür</button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-4 md:grid-cols-2 md:items-end lg:grid-cols-[2fr_1fr_1.3fr_auto]">
        <div><label className="label" htmlFor="d-p">Məhsul</label><select id="d-p" className="input" value={id} onChange={(e) => { setId(e.target.value); setMsg(null); }}><option value="">Seçin</option>{products.map((x) => <option key={x.id} value={x.id}>{x.name} · {money(x.price)}</option>)}</select></div>
        <div><label className="label" htmlFor="d-n">Endirimli qiymət (₼)</label><input id="d-n" inputMode="decimal" className="input" value={price} onChange={(e) => { setPrice(e.target.value); setMsg(null); }} /></div>
        <div><label className="label" htmlFor="d-u">Bitmə vaxtı (Bakı)</label><input id="d-u" type="datetime-local" className="input" value={until} disabled={!hasUntil} onChange={(e) => setUntil(e.target.value)} /></div>
        <button type="button" className="btn-primary min-h-[50px]" disabled={busy || Boolean(problem)} onClick={async () => {
          if (!p || problem || !confirm(`${p.name}: ${money(p.price)} əvəzinə ${money(n)}. Müştərilər dərhal bu qiymətlə sifariş verəcək. Davam edilsin?`)) return;
          if (await put(p.id, { promo_price: Math.round(n * 100) / 100, ...(hasUntil ? { promo_until: fromBaku(until) } : {}) })) { setId(''); setPrice(''); setUntil(''); }
        }}>Endirim et</button>
      </div>
      <p className={NOTE}>{hasUntil ? 'Bitmə vaxtı boş qalsa, endirim siz götürənə qədər davam edir. Vaxt bitəndə adi qiymət özü qayıdır.' : 'Bitmə vaxtı baza yeniləməsindən sonra işləyəcək.'}</p>
      {(msg || (p && price && problem)) && <p role="status" className="mt-3 text-sm text-ivory-200">{msg ?? problem}</p>}
    </Panel>
  );
}

/** Everything the owner decides about the homepage: banners, bestsellers, discounts, Instagram and the promo line. */
export function HomePage({ sb }: { sb: SB }) {
  const row = useQuery<any[]>(async () => sb.from('settings').select('*').eq('key', 'home'), []);
  const q = useQuery<any[]>(async () => sb.from('products').select('*').eq('active', true).order('sort'), []);
  const [d, setD] = useState<Saved | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [find, setFind] = useState('');
  const [bestErr, setBestErr] = useState<string | null>(null);
  useEffect(() => {
    if (row.data) setD({ ...EMPTY, ...(row.data[0]?.value ?? {}) });
  }, [row.data]);
  if (row.error || q.error) return <ErrorNote error={row.error || q.error} />;
  if (!d || !q.data) return <p className="text-sm text-ivory-400">Yüklənir…</p>;

  const installed = Boolean(row.data?.length);
  const products = q.data.map(productFromRow);
  const hasUntil = q.data.some((r) => 'promo_until' in r);
  const sets = products.filter((p) => p.category === 'sets');
  const best = products.filter((p) => p.isBestseller);
  const needle = find.trim().toLocaleLowerCase('az');
  const shown = needle ? products.filter((p) => p.name.toLocaleLowerCase('az').includes(needle)) : sets;
  const change = (part: Partial<Saved>) => { setD({ ...d, ...part }); setDirty(true); setMsg(null); };
  const insta = d.instagram.trim() ? instagramUrl(d.instagram) : null;
  const bad = d.banners.some((b) => b.active && !b.title.trim()) ? 'Aktiv bannerin başlığı boş ola bilməz' : d.banners.some((b) => safeHref(b.href) !== b.href) ? 'Bannerin keçid ünvanı düzgün deyil' : d.instagram.trim() && !insta ? 'Instagram adı düzgün deyil' : null;

  const updateProduct = async (id: string, set: Record<string, unknown>) => {
    // shown at once; put back when the database refuses
    const old = (q.data ?? []).find((r) => r.id === id);
    const put = (row: any) => q.setData((rows) => (rows ?? []).map((r) => (r.id === id ? { ...r, ...row } : r)));
    put(set);
    const { data, error } = await sb.from('products').update(set).eq('id', id).select('id');
    if (!error && data?.length) return null;
    put(Object.fromEntries(Object.keys(set).map((k) => [k, old?.[k]])));
    return error?.message ?? 'məhsul yenilənmədi';
  };
  const save = async () => {
    setBusy(true);
    const { data, error } = await sb.from('settings').update({ value: { ...d, promo: d.promo.trim().toUpperCase() } }).eq('key', 'home').select('key');
    setBusy(false);
    if (error || !data?.length) return setMsg(`Xəta: ${error?.message ?? 'yadda saxlanılmadı'}`);
    setDirty(false);
    setMsg('Yadda saxlanıldı. Saytda bir dəqiqəyə qədər görünəcək.');
  };

  return (
    <>
      {!installed && <p className="rounded-xl bg-shu/20 p-4 text-sm">Bannerlər, Instagram və endirimin bitmə vaxtı üçün baza yeniləməsi (phase6) hələ tətbiq olunmayıb. Bestseller və endirimli qiymət indi də işləyir.</p>}
      <Panel title={`Kampaniya bannerləri (${d.banners.filter((b) => b.active).length} aktiv)`} actions={<button type="button" disabled={!installed || d.banners.length >= 6} className="btn-ghost !px-4 !py-2.5 text-xs" onClick={() => change({ banners: [...d.banners, { id: Date.now().toString(36), title: '', text: '', button: 'Menyuya bax', href: '/menu/', imageUrl: null, imageMeta: null, active: false }] })}>+ Yeni banner</button>}>
        <p className="mb-4 text-sm text-ivory-400">Yalnız aktiv bannerlər görünür. Aktiv banner yoxdursa, ana səhifədə reklam yeri qalmır.</p>
        <div className="space-y-4">
          {d.banners.map((b, i) => (
            <BannerForm key={b.id} b={b} sb={sb} photos={products.filter(hasPhoto)} first={i === 0} last={i === d.banners.length - 1}
              onChange={(n) => change({ banners: d.banners.map((x) => (x.id === b.id ? n : x)) })}
              onRemove={() => change({ banners: d.banners.filter((x) => x.id !== b.id) })}
              onMove={(s) => { const l = [...d.banners]; [l[i], l[i + s]] = [l[i + s], l[i]]; change({ banners: l }); }} />
          ))}
        </div>
      </Panel>
      <Panel title="Instagram və promo kod">
        <div className="grid gap-4 md:grid-cols-2">
          <div><label className="label" htmlFor="h-i">Instagram</label><input id="h-i" className="input" disabled={!installed} value={d.instagram} placeholder="@hesab_adı" onChange={(e) => change({ instagram: e.target.value })} /><p className={`${NOTE} break-all`}>{insta ? insta.url : 'Boş qalsa, saytda Instagram görünmür.'}</p></div>
          <div><label className="label" htmlFor="h-p">Ana səhifədəki promo kod</label><input id="h-p" className="input uppercase" disabled={!installed} value={d.promo} onChange={(e) => change({ promo: e.target.value })} /><p className={NOTE}>“Promo kodlar” bölməsində aktiv olmalıdır. Kod söndürüləndə və ya boş qalanda bölmə özü gizlənir.</p></div>
        </div>
      </Panel>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-4 rounded-2xl border border-ivory/10 bg-ink-900 p-4">
        <button type="button" className="btn-primary" disabled={!installed || !dirty || busy || Boolean(bad)} onClick={save}>{busy ? '…' : 'Bannerləri və məlumatları saxla'}</button>
        <span role="status" className={cx('text-sm', bad ? 'text-red-300' : 'text-ivory-400')}>{bad ?? msg ?? (dirty ? 'Yadda saxlanılmamış dəyişiklik var' : '')}</span>
      </div>
      <Panel title={`Ən çox seçilənlər (${best.length})`}>
        <p className="mb-4 text-sm text-ivory-400">İşarələdiyiniz setlər ana səhifədə “Ən çox seçilən setlər” başlığı ilə çıxır. Heç nə işarələnməyibsə, başlıq “Süfrə üçün setlər” olur. İşarə dərhal saxlanılır.</p>
        {best.length > 0 && <p className="mb-3 text-sm">Seçilib: {best.map((p) => p.name).join(', ')}</p>}
        <input className="input mb-3 !py-2.5 md:max-w-sm" placeholder="Bütün məhsullarda axtar…" aria-label="Məhsul axtar" value={find} onChange={(e) => setFind(e.target.value)} />
        <div className="grid max-h-[420px] gap-x-6 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <label key={p.id} className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#F67626]" checked={p.isBestseller} onChange={async (e) => setBestErr(await updateProduct(p.id, { is_bestseller: e.target.checked }))} />
              <span>{p.name}<span className="ml-1.5 text-xs text-ivory-400">{p.category !== 'sets' && `${categoryById[p.category].name} · `}{money(p.price)}</span></span>
            </label>
          ))}
        </div>
        <ErrorNote error={bestErr} />
      </Panel>
      <Discounts products={products} hasUntil={hasUntil} onSave={updateProduct} />
    </>
  );
}
