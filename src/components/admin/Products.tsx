'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import type { BadgeId, Product, VisualKind } from '@/lib/types';
import { categories, categoryById } from '@/data/categories';
import { productFromRow, productToRow } from '@/lib/mappers';
import { PRODUCT_BUCKET } from '@/lib/supabase';
import { money, cx } from '@/lib/format';
import { Panel, ErrorNote, useQuery, type SB } from './shared';

const VISUALS: VisualKind[] = ['philadelphia', 'california', 'cheese', 'maki', 'hot-crab', 'hot-chicken', 'hot-salmon', 'tempura-shrimp', 'dragon', 'burger', 'drink', 'soy', 'wasabi', 'ginger', 'sauce', 'noodles', 'nigiri', 'edamame', 'snack', 'set'];
const BADGES: [BadgeId, string][] = [['bestseller', 'Bestseller'], ['popular', 'Populyar'], ['new', 'Yeni'], ['offer', 'Xüsusi təklif']];

const blank = (): Product => ({
  id: '', name: '', category: 'rolls', pieces: 8, price: 0, promoPrice: null, description: '', ingredients: [], imageUrl: null,
  visual: 'philadelphia', badges: [], isBestseller: false, active: true, inBuilder: true, sort: 100, isPlaceholder: false,
});

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export function Products({ sb }: { sb: SB }) {
  const q = useQuery<any[]>(async () => sb.from('products').select('*').order('category').order('sort'), []);
  const [edit, setEdit] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const list = (q.data ?? []).map(productFromRow).filter((p) => (!cat || p.category === cat) && p.name.toLowerCase().includes(search.toLowerCase()));

  const save = async () => {
    if (!edit) return;
    if (!edit.name.trim() || edit.price < 0 || edit.pieces < 1) return setErr('Ad, qiymət və parça sayı vacibdir');
    const p = { ...edit, id: edit.id || slugify(edit.name) };
    setBusy(true);
    const { error } = await sb.from('products').upsert(productToRow(p));
    setBusy(false);
    if (error) return setErr(error.message);
    setEdit(null);
    q.reload();
  };

  const remove = async (p: Product) => {
    if (!confirm(`"${p.name}" silinsin? Bu əməliyyat geri qaytarılmır. (Gizlətmək üçün "Aktiv" seçimini söndürə bilərsiniz.)`)) return;
    const { error } = await sb.from('products').delete().eq('id', p.id);
    if (error) alert(error.message);
    else q.reload();
  };

  const upload = async (file: File) => {
    if (!edit) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return setErr('Yalnız JPG, PNG, WebP və ya AVIF şəkil yükləyin');
    if (file.size > 15 * 1024 * 1024) return setErr('Şəkil çox böyükdür (maks. 15 MB)');
    setBusy(true);
    setErr(null);
    // shrink to max 1200px WebP in the browser: faster menu, smaller storage (falls back to the original file)
    let body: Blob = file;
    let type = file.type;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
      const webp = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.84));
      if (webp && webp.type === 'image/webp' && webp.size < file.size) { body = webp; type = 'image/webp'; }
    } catch {}
    if (body.size > 5 * 1024 * 1024) { setBusy(false); return setErr('Şəkil 5 MB-dan böyükdür, kiçildin və yenidən yükləyin'); }
    const ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/avif': 'avif' }[type] ?? 'jpg';
    const path = `products/${slugify(edit.id || edit.name) || 'item'}-${Date.now()}.${ext}`;
    const { error } = await sb.storage.from(PRODUCT_BUCKET).upload(path, body, { cacheControl: '31536000', upsert: true, contentType: type });
    setBusy(false);
    if (error) return setErr('Şəkil yüklənmədi. Yenidən cəhd edin.');
    const { data } = sb.storage.from(PRODUCT_BUCKET).getPublicUrl(path);
    setEdit({ ...edit, imageUrl: data.publicUrl });
  };

  const F = <K extends keyof Product>(k: K, v: Product[K]) => edit && setEdit({ ...edit, [k]: v });

  return (
    <Panel
      title="Məhsullar"
      actions={<button className="btn-primary !px-4 !py-2 text-xs" onClick={() => { setEdit(blank()); setIsNew(true); setErr(null); }}>+ Yeni məhsul</button>}
    >
      <ErrorNote error={q.error} />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input !w-60 !py-2 text-sm" placeholder="Axtar…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input !w-auto !py-2 text-sm" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Bütün kateqoriyalar</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-ivory-400">
            <tr><th className="p-2">Məhsul</th><th className="p-2">Kateqoriya</th><th className="p-2">Parça</th><th className="p-2">Qiymət</th><th className="p-2">Status</th><th className="p-2" /></tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="border-t border-ivory/5">
                <td className="p-2">
                  <div className="flex items-center gap-3">
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
                    ) : <span className="grid h-10 w-10 place-items-center rounded-lg bg-ink-900 font-jp text-xs text-ivory-400">3D</span>}
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-ivory-400">{p.badges.join(', ')}{p.isPlaceholder && <span className="ml-1 text-leaf">· təsdiqlənməyib</span>}</p>
                    </div>
                  </div>
                </td>
                <td className="p-2 text-ivory-400">{categoryById[p.category]?.name}</td>
                <td className="p-2">{p.pieces}</td>
                <td className="p-2">{money(p.price)}{p.promoPrice ? <span className="block text-xs text-emerald-300">Promo: {money(p.promoPrice)}</span> : null}</td>
                <td className="p-2"><span className={cx('rounded-full px-2.5 py-1 text-xs', p.active ? 'bg-emerald-400/15 text-emerald-300' : 'bg-ivory/10 text-ivory-400')}>{p.active ? 'Aktiv' : 'Gizli'}</span></td>
                <td className="p-2 text-right">
                  <button className="mr-3 text-sushi hover:underline" onClick={() => { setEdit(p); setIsNew(false); setErr(null); }}>Redaktə</button>
                  <button className="text-ivory-400 hover:text-shu" onClick={() => remove(p)}>Sil</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4" onClick={() => setEdit(null)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-ivory/10 bg-ink-800 p-6">
            <h3 className="mb-5 font-display text-2xl">{isNew ? 'Yeni məhsul' : `Redaktə: ${edit.name}`}</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2"><label className="label">Ad</label><input className="input" value={edit.name} onChange={(e) => F('name', e.target.value)} /></div>
              {isNew && <div className="md:col-span-2"><label className="label">ID (boş qalsa addan yaranır)</label><input className="input" value={edit.id} onChange={(e) => F('id', slugify(e.target.value))} /></div>}
              <div><label className="label">Kateqoriya</label>
                <select className="input" value={edit.category} onChange={(e) => F('category', e.target.value as Product['category'])}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select></div>
              <div><label className="label">3D vizual</label>
                <select className="input" value={edit.visual} onChange={(e) => F('visual', e.target.value as VisualKind)}>
                  {VISUALS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select></div>
              <div><label className="label">Qiymət (AZN)</label><input type="number" step="0.01" min="0" className="input" value={edit.price} onChange={(e) => F('price', Number(e.target.value))} /></div>
              <div><label className="label">Promo qiymət (boş = yoxdur)</label><input type="number" step="0.01" min="0" className="input" value={edit.promoPrice ?? ''} onChange={(e) => F('promoPrice', e.target.value === '' ? null : Number(e.target.value))} /></div>
              <div><label className="label">Parça sayı</label><input type="number" min="1" className="input" value={edit.pieces} onChange={(e) => F('pieces', Number(e.target.value))} /></div>
              <div><label className="label">Sıra</label><input type="number" className="input" value={edit.sort} onChange={(e) => F('sort', Number(e.target.value))} /></div>
              <div className="md:col-span-2"><label className="label">Təsvir</label><textarea rows={2} className="input" value={edit.description} onChange={(e) => F('description', e.target.value)} /></div>
              <div className="md:col-span-2"><label className="label">Tərkib (vergüllə)</label><input className="input" value={edit.ingredients.join(', ')} onChange={(e) => F('ingredients', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} /></div>
              <div className="md:col-span-2">
                <label className="label">Şəkil</label>
                <div className="flex items-center gap-4">
                  {edit.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={edit.imageUrl} alt="" className="h-20 w-20 rounded-xl object-cover" />
                  )}
                  <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} className="text-sm" />
                  {edit.imageUrl && <button className="text-xs text-shu" onClick={() => F('imageUrl', null)}>Şəkli sil</button>}
                </div>
                <p className="mt-1 text-xs text-ivory-400">Şəkil olmasa, məhsul 3D modeldən avtomatik göstərilir.</p>
              </div>
              <div className="md:col-span-2 flex flex-wrap gap-2">
                {BADGES.map(([b, l]) => (
                  <button key={b} type="button" onClick={() => F('badges', edit.badges.includes(b) ? edit.badges.filter((x) => x !== b) : [...edit.badges, b])} className={cx('chip !py-1.5 text-xs', edit.badges.includes(b) && 'chip-active')}>{l}</button>
                ))}
              </div>
              <div className="md:col-span-2 grid grid-cols-2 gap-2 text-sm">
                {([['active', 'Aktiv (saytda görünür)'], ['isBestseller', 'Bestseller bölməsində'], ['inBuilder', '3D qutu builder-də'], ['isPlaceholder', 'Qiymət təsdiqlənməyib']] as const).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={Boolean(edit[k])} onChange={(e) => F(k, e.target.checked)} className="accent-[#F67626]" />{l}</label>
                ))}
              </div>
            </div>
            {err && <p className="mt-4 text-sm text-shu">{err}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setEdit(null)}>Ləğv et</button>
              <button className="btn-primary" onClick={save} disabled={busy}>{busy ? '…' : 'Yadda saxla'}</button>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
