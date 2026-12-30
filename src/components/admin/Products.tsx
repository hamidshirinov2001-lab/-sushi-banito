'use client';
import { uploadProductPhoto, MAX_ORIGINAL_BYTES } from '@/lib/productImages';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import type { BadgeId, Product, VisualKind } from '@/lib/types';
import { categories, categoryById } from '@/data/categories';
import { productFromRow, productToRow } from '@/lib/mappers';
import { PRODUCT_BUCKET, ORIGINALS_BUCKET } from '@/lib/supabase';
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
    if (!edit.name.trim() || edit.price < 0) return setErr('Ad və qiymət vacibdir');
    // 0 is a real value (sets, drinks, sauces); an emptied field is NaN and is not turned into 0
    if (!Number.isInteger(edit.pieces) || edit.pieces < 0) return setErr('Parça sayı 0 və ya müsbət tam ədəd olmalıdır');
    const p = { ...edit, id: edit.id || slugify(edit.name) };
    setBusy(true);
    // The management program's "Saytla sinxronlaşdır" hides products marked 'site' (the first sample menu). One that is added
    // or shown here on purpose is marked 'admin', so a later synchronisation leaves it on the menu.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const before = (q.data ?? []).find((r: any) => r.id === p.id);
    const row: Record<string, unknown> = productToRow(p);
    if (!before || (before.source === 'site' && p.active)) row.source = 'admin';
    const { error } = await sb.from('products').upsert(row);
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

  const [progress, setProgress] = useState<string | null>(null);
  const upload = async (file: File) => {
    if (!edit) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return setErr('Yalnız JPG, PNG, WebP və ya AVIF şəkil yükləyin');
    if (file.size > MAX_ORIGINAL_BYTES) return setErr('Şəkil çox böyükdür (maks. 20 MB)');
    // the photo is stored under the product's own id, so it can only belong to this product
    const id = edit.id || slugify(edit.name);
    if (!id) return setErr('Əvvəlcə məhsulun adını yazın, sonra şəkil yükləyin');
    setBusy(true);
    setErr(null);
    try {
      const { imageUrl, meta } = await uploadProductPhoto(sb, PRODUCT_BUCKET, ORIGINALS_BUCKET, id, file, setProgress);
      setEdit({ ...edit, id, imageUrl, imageMeta: meta });
    } catch {
      setErr('Şəkil yüklənmədi. İnternet bağlantısını yoxlayıb yenidən cəhd edin.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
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
                    ) : <span className="grid h-10 w-10 place-items-center rounded-lg bg-ink-900 text-center text-[9px] leading-tight text-ivory-400">foto yox</span>}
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
              <div><label className="label">Parça sayı</label><input type="number" min="0" step="1" className="input" value={Number.isNaN(edit.pieces) ? '' : edit.pieces} onChange={(e) => F('pieces', e.target.value === '' ? NaN : Number(e.target.value))} /></div>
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
                  {edit.imageUrl && <button className="text-xs text-red-300" onClick={() => setEdit({ ...edit, imageUrl: null, imageMeta: null })}>Şəkli sil</button>}
                  {progress && <span className="text-xs text-ivory-400" role="status">{progress}</span>}
                  {edit.imageMeta && !progress && <span className="text-xs text-ivory-400">Orijinal saxlanılıb · {edit.imageMeta.widths.length} ölçü · {edit.imageMeta.avif ? 'AVIF + WebP' : 'WebP'}</span>}
                </div>
                <p className="mt-1 text-xs text-ivory-400">Şəkil olmasa, saytda neytral işarə göstərilir.</p>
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
            {err && <p role="alert" className="mt-4 text-sm text-red-300">{err}</p>}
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
