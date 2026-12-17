'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';
import { categories } from '@/data/categories';
import { promotions } from '@/data/site';
import { money, cx } from '@/lib/format';
import { ProductCard } from '@/components/ui/ProductCard';
import { ProductImage } from '@/components/ui/ProductImage';
import { SectionTitle } from '@/components/ui/bits';

const reveal = {
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] },
} as const;

export function Marquee() {
  const words = ['Philadelphia', '寿司', 'California', 'Tempura', '巻き', 'Hot Rolls', 'Dragon', '一期一会', 'Maki', 'Sushi Bakı'];
  return (
    <div className="relative overflow-hidden border-y border-ivory/5 py-6">
      <motion.div className="flex w-max gap-12 whitespace-nowrap font-display text-3xl italic text-ivory/25 md:text-5xl" animate={{ x: ['0%', '-50%'] }} transition={{ repeat: Infinity, duration: 40, ease: 'linear' }}>
        {[...words, ...words].map((w, i) => (
          <span key={i} className={i % 3 === 1 ? 'font-jp not-italic text-sushi/40' : ''}>
            {w} <span className="mx-6 text-leaf/40">✦</span>
          </span>
        ))}
      </motion.div>
    </div>
  );
}

export function SignatureSets() {
  const products = useCatalog((s) => s.products);
  // show 6 sets: those with a known piece count first, then the rest
  const sets = products.filter((p) => p.category === 'sets').sort((a, b) => (b.pieces > 0 ? 1 : 0) - (a.pieces > 0 ? 1 : 0) || a.sort - b.sort).slice(0, 6);
  return (
    <section id="sets" className="container-x scroll-mt-24 pt-24 md:pt-36">
      <SectionTitle eyebrow="Xüsusi setlər" title="Paylaşmaq üçün yaradılıb" jp="セット">
        <Link href="/menu?cat=sets" className="btn-ghost self-start md:self-auto">Bütün setlər →</Link>
      </SectionTitle>
      <div className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
        {sets.map((p) => (
          <div key={p.id} className="w-[82vw] shrink-0 snap-center md:w-auto">
            <ProductCard product={p} large />
          </div>
        ))}
      </div>
    </section>
  );
}

export function BuilderTeaser() {
  const products = useCatalog((s) => s.products);
  const showcase = (['philadelphia', 'hot-crab', 'california'] as const).map((v) => products.find((p) => p.visual === v)).filter(Boolean) as typeof products;
  return (
    <section className="container-x pt-24 md:pt-36">
      <motion.div {...reveal} className="relative overflow-hidden rounded-[2.5rem] border border-leaf/15 bg-[radial-gradient(ellipse_at_80%_50%,rgba(246,118,38,.22),transparent_55%),linear-gradient(135deg,#1e1c1a,#121110)] p-8 md:p-16">
        <span className="pointer-events-none absolute -right-6 top-1/2 -translate-y-1/2 font-jp text-[22rem] leading-none text-ivory/[0.025]">箱</span>
        <div className="relative grid items-center gap-10 md:grid-cols-2">
          <div>
            <p className="eyebrow mb-4">İnteraktiv 3D qutu</p>
            <h2 className="h-display text-4xl md:text-6xl">
              Öz sushi qutunu <span className="italic text-sushi">özün qur.</span>
            </h2>
            <p className="mt-5 max-w-md text-ivory-200">Rolları seç, onların qutuya düşməsini izlə, soya, vasabi və zəncəfil əlavə et. Qiymət hər klikdə yenilənir.</p>
            <ol className="mt-8 space-y-3 text-sm text-ivory-200">
              {['Kateqoriya seç', 'Rolları qutuya at', 'Bir kliklə səbətə göndər'].map((s, i) => (
                <li key={s} className="flex items-center gap-3">
                  <span className="grid h-7 w-7 place-items-center rounded-full border border-sushi/40 text-xs text-sushi">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <Link href="/builder" className="btn-primary mt-10 !px-8 !py-4 text-base">Qutunu qurmağa başla →</Link>
          </div>
          <div className="relative grid grid-cols-3 gap-3">
            {showcase.map((p, i) => (
              <motion.div key={p.id} animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 4, delay: i * 0.6, ease: 'easeInOut' }} className="aspect-square rounded-3xl border border-ivory/5 bg-ink/40 p-2">
                <ProductImage product={p} />
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

export function Bestsellers() {
  const products = useCatalog((s) => s.products);
  const marked = products.filter((p) => p.isBestseller && p.category !== 'sets');
  // until bestsellers are marked in the admin panel, show the rolls
  const best = (marked.length ? marked : products.filter((p) => p.category === 'rolls' && p.inBuilder)).slice(0, 4);
  return (
    <section className="container-x pt-24 md:pt-36">
      <SectionTitle eyebrow={marked.length ? 'Ən çox sifariş edilənlər' : 'Rollar'} title={marked.length ? 'Bestsellerlər' : 'Sevilən rollar'} jp="人気">
        <Link href="/menu" className="btn-ghost self-start md:self-auto">Menyuya keç →</Link>
      </SectionTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {best.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

export function CategoryTiles() {
  const byId = useCatalog((s) => s.products);
  const cats = categories.filter((c) => c.inMenu && c.id !== 'extras');
  return (
    <section className="container-x pt-24 md:pt-36">
      <SectionTitle eyebrow="Menyu" title="Nə istəyirsən bu gün?" jp="品書き" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4">
        {cats.map((c, i) => {
          const sample = byId.find((p) => p.category === c.id);
          return (
            <motion.div key={c.id} {...reveal} transition={{ ...reveal.transition, delay: i * 0.04 }}>
              <Link href={`/menu?cat=${c.id}`} className="group card relative flex aspect-[4/5] flex-col justify-between overflow-hidden p-4 hover:border-sushi/40">
                <span className="font-jp text-sm text-leaf/70">{c.jp}</span>
                {sample && (
                  <div className="absolute inset-x-2 top-8 bottom-14 transition duration-500 group-hover:scale-110">
                    <ProductImage product={sample} />
                  </div>
                )}
                <span className="relative font-display text-lg leading-tight md:text-xl">{c.name}</span>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

export function RecentlyViewed() {
  const recent = useUI((s) => s.recent);
  const byId = useCatalog((s) => s.byId);
  const items = recent.map((id) => byId[id]).filter(Boolean).slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="container-x pt-24">
      <SectionTitle eyebrow="Sizin üçün" title="Son baxdıqlarınız" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

export function Promotions() {
  return (
    <section className="container-x pt-24 md:pt-36">
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {promotions.map((p, i) => (
          <motion.div
            key={p.id}
            {...reveal}
            transition={{ ...reveal.transition, delay: i * 0.1 }}
            className={cx('relative overflow-hidden rounded-[2rem] p-8 md:p-10', i === 0 ? 'bg-shu' : 'border border-ivory/10 bg-ink-700')}
          >
            <span className="pointer-events-none absolute -bottom-6 right-2 font-jp text-[9rem] leading-none text-ivory/10">{p.jp}</span>
            <p className="eyebrow !text-ivory/70">Təklif</p>
            <h3 className="h-display mt-3 text-3xl md:text-4xl">{p.title}</h3>
            <p className="mt-3 max-w-sm text-ivory/80">{p.text}</p>
            {p.code && <p className="mt-6 inline-block rounded-full border border-dashed border-ivory/50 px-4 py-2 font-mono tracking-widest">{p.code}</p>}
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function DeliverySection() {
  const zones = useCatalog((s) => s.zones);
  const zoneId = useCart((s) => s.zoneId);
  const setZone = useCart((s) => s.setZone);
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const m = new Map<number, typeof zones>();
    zones.forEach((z) => m.set(z.fee, [...(m.get(z.fee) ?? []), z]));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [zones]);
  const sel = zones.find((z) => z.id === zoneId);
  return (
    <section id="delivery" className="container-x scroll-mt-24 pt-24 md:pt-36">
      <SectionTitle eyebrow="Çatdırılma" title="Bakının hər yerinə" jp="配達" />
      <div className="grid gap-6 md:grid-cols-[380px_1fr]">
        <div className="card p-6 md:p-8">
          <label className="label" htmlFor="zone-check">Ərazinizi seçin</label>
          <select id="zone-check" className="input" value={zoneId} onChange={(e) => setZone(e.target.value)}>
            <option value="">Ərazi seçin</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>{z.name}</option>
            ))}
          </select>
          <div className="mt-8 rounded-2xl bg-ink-900 p-6 text-center">
            <p className="text-xs uppercase tracking-widest text-ivory-400">Çatdırılma haqqı</p>
            <p className="mt-2 font-display text-5xl text-sushi">{sel ? (sel.fee === 0 ? 'Pulsuz' : money(sel.fee)) : '—'}</p>
            {sel && <p className="mt-2 text-sm text-ivory-200">{sel.name}</p>}
          </div>
        </div>
        <div className="card p-6 md:p-8">
          <input className="input mb-6" placeholder="Ərazi axtar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ərazi axtar" />
          <div className="space-y-6">
            {groups.map(([fee, zs]) => {
              const list = zs.filter((z) => z.name.toLowerCase().includes(q.toLowerCase()));
              if (!list.length) return null;
              return (
                <div key={fee}>
                  <p className="mb-3 text-sm font-semibold text-leaf">{fee === 0 ? 'PULSUZ' : `${fee} AZN`}</p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((z) => (
                      <button key={z.id} onClick={() => setZone(z.id)} className={cx('chip !py-1.5 text-xs', z.id === zoneId && 'chip-active')}>
                        {z.name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function BranchesSection() {
  const branches = useCatalog((s) => s.branches);
  const branchId = useCart((s) => s.branchId);
  const setBranch = useCart((s) => s.setBranch);
  const t = useT();
  return (
    <section id="branches" className="container-x scroll-mt-24 pt-24 md:pt-36">
      <SectionTitle eyebrow={t.nav.branches} title="İki filial, bir dad" jp="店舗" />
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {branches.map((b) => (
          <motion.div key={b.id} {...reveal} className={cx('card relative overflow-hidden p-8', branchId === b.id && '!border-sushi/50')}>
            <div className="flex items-start justify-between">
              <h3 className="font-display text-3xl">{b.name.replace('Sushi Banito – ', '')}</h3>
              <span className={cx('rounded-full px-3 py-1 text-xs', b.available ? 'bg-emerald-500/15 text-emerald-300' : 'bg-shu/20 text-shu')}>
                {b.available ? '● Açıqdır' : 'Müvəqqəti bağlı'}
              </span>
            </div>
            <dl className="mt-6 space-y-3 text-sm">
              <div><dt className="text-ivory-400">Ünvan</dt><dd>{b.address}</dd></div>
              <div><dt className="text-ivory-400">İş saatları</dt><dd>{b.hours}</dd></div>
              <div><dt className="text-ivory-400">Əlaqə</dt><dd><a className="hover:text-sushi" href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a></dd></div>
              <div><dt className="text-ivory-400">Çatdırılma əhatəsi</dt><dd>{b.coverage}</dd></div>
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              <button disabled={!b.available} onClick={() => setBranch(b.id)} className={branchId === b.id ? 'btn-primary' : 'btn-ghost'}>
                {branchId === b.id ? '✓ Seçildi' : 'Bu filialı seç'}
              </button>
              <a href={`https://wa.me/${b.whatsapp}`} target="_blank" rel="noreferrer" className="btn-ghost">WhatsApp</a>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="container-x pt-24 md:pt-36">
      <motion.div {...reveal} className="relative overflow-hidden rounded-[2.5rem] border border-ivory/10 px-8 py-16 text-center md:py-24">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(144,0,0,.25),transparent_65%)]" />
        <p className="relative font-jp text-leaf">いただきます</p>
        <h2 className="h-display relative mt-4 text-5xl md:text-7xl">Acmısan? <span className="italic text-sushi">Biz hazırıq.</span></h2>
        <div className="relative mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/menu" className="btn-primary !px-8 !py-4 text-base">Sifariş et</Link>
          <a href="tel:+994519759038" className="btn-ghost !px-8 !py-4 text-base">Zəng et</a>
        </div>
      </motion.div>
    </section>
  );
}
