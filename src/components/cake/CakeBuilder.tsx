'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCake } from '@/store/cake';
import { useCart } from '@/store/cart';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { cx, money } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';
import {
  azDate, bakuDay, BASES, cakeProblem, countCake, DRAWN, eligible, fitProblem, minimumText, OCCASIONS, occasionName, PATTERNS, PLATE_NAME, priceCake, SHAPE_NAME,
  THEMES, TYPE_INFO, typeName, typeRange, type CakeConfig, type CakeDesign, type CakePattern, type CakeTheme,
} from '@/lib/cake';
import type { Product } from '@/lib/types';
import { ProductImage, hasPhoto } from '@/components/ui/ProductImage';
import { AnimatedPrice } from '@/components/ui/AnimatedPrice';
import { Qty } from '@/components/ui/bits';
import { CakePlan } from './CakePlan';
import { CakePreview } from './CakePreview';

const STEPS = ['Növ', 'Rollar', 'Dizayn', 'Detallar', 'Yoxlama'];

export function CakeBuilder() {
  const { config, loaded, load } = useCake();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    load(true);
  }, [load]);
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pb-6 pt-[84px] md:px-8 md:pt-[112px] lg:pb-16">
      <h1 className="h-display text-[clamp(1.5rem,7vw,2.1rem)] md:text-5xl">Öz Sushi Tortunu Özün Hazırla</h1>
      <p className="mt-2 max-w-xl text-sm text-ivory-200 md:text-base">Xüsusi gününü öz zövqünə uyğun sushi tortla qeyd et.</p>
      {!mounted || (!config && !loaded) ? (
        <div className="shimmer mt-6 h-[60vh] rounded-3xl" />
      ) : config?.enabled ? (
        <Wizard config={config} />
      ) : (
        <div className="card mt-8 p-8 text-center">
          <p className="font-display text-2xl font-bold">Sushi tort sifarişi hazırda qəbul olunmur</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ivory-400">Menyudan set seçə və ya bizimlə əlaqə saxlaya bilərsiniz.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/menu/?cat=sets" className="btn-primary min-h-[48px]">Setlərə bax</Link>
            <a href="tel:+994519759038" className="btn-ghost min-h-[48px]">+994 51 975 90 38</a>
          </div>
        </div>
      )}
    </div>
  );
}

function Wizard({ config }: { config: CakeConfig }) {
  const { draft, step, editing, setDraft, setStep, reset } = useCake();
  const byId = useCatalog((s) => s.byId);
  const products = useCatalog((s) => s.products);
  const catalogLoaded = useCatalog((s) => s.loaded);
  const { notify, setCartOpen } = useUI.getState();
  const panel = useRef<HTMLDivElement>(null);
  const [tried, setTried] = useState(false);

  const options = useMemo(() => products.filter((p) => eligible(p, config)), [products, config]);
  // what the owner has switched off (or a product that left the menu) is dropped from the draft instead of failing at the end
  useEffect(() => {
    if (!catalogLoaded) return;
    const d = useCake.getState().draft;
    const fix: Partial<CakeDesign> = {};
    const items = d.items.filter((i) => eligible(byId[i.productId], config));
    if (items.length !== d.items.length) fix.items = items;
    if (!config.types.some((t) => t.id === d.type && t.on)) {
      const t = config.types.find((x) => x.on);
      if (t) Object.assign(fix, { type: t.id, shape: t.id === 'custom' ? 'heart' : 'round' });
    }
    if (!config.plates.some((x) => x.id === d.plate && x.on)) fix.plate = config.plates.find((x) => x.on)?.id ?? d.plate;
    if (!config.bases.some((x) => x.id === d.base && x.on)) fix.base = config.bases.find((x) => x.on)?.id ?? d.base;
    const decorations = d.decorations.filter((x) => config.decorations.some((y) => y.id === x && y.on));
    if (decorations.length !== d.decorations.length) fix.decorations = decorations;
    if (Object.keys(fix).length) setDraft(fix);
  }, [byId, config, catalogLoaded, setDraft]);

  const count = countCake(draft.items, byId, config);
  const hasSets = options.some((p) => p.category === 'sets');
  const price = priceCake(draft, byId, config);
  const fit = count.pieces > 0 && count.enough ? fitProblem(draft, count.pieces, config) : null;
  const range = typeRange(draft.type, draft.shape, config);
  const tooMany = count.pieces > range.max;
  const problem = cakeProblem(draft, byId, config);
  const blocked = problem && problem.step <= step ? problem : null;

  const go = (n: number) => {
    setTried(false);
    setStep(n);
    const top = (panel.current?.getBoundingClientRect().top ?? 0) + window.scrollY - (window.innerWidth < 1024 ? window.innerHeight * 0.36 + 150 : 120);
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
  };
  const next = () => {
    if (blocked) return setTried(true);
    if (step < 5) return go(step + 1);
    useCart.getState().addCake(draft);
    notify(editing ? 'Tort yeniləndi' : 'Sushi tort səbətə əlavə olundu');
    reset();
    setCartOpen(true);
  };
  const setQty = (id: string, q: number) =>
    setDraft({ items: q <= 0 ? draft.items.filter((i) => i.productId !== id) : draft.items.some((i) => i.productId === id) ? draft.items.map((i) => (i.productId === id ? { ...i, qty: Math.min(30, q) } : i)) : [...draft.items, { productId: id, qty: 1 }] });

  const status = !count.pieces ? 'Rolları seçin, tort burada yığılacaq' : !count.enough ? `Daha ${count.missingRolls} roll${hasSets ? ` və ya ${config.min_set_pieces}+ ədədlik set` : ''}` : fit ? (tooMany ? 'Bu növə sığmır' : `Daha ${range.min - count.pieces} ədəd lazımdır`) : 'Minimum tamamdır';
  const cta = step === 5 ? (editing ? 'Tortu yenilə' : 'Səbətə at') : 'Davam et';

  return (
    <div className="mt-4 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(400px,1fr)] lg:items-start lg:gap-8">
      {/* preview: always in sight while choosing */}
      <div className="sticky top-[67px] z-30 -mx-4 [@media(max-height:500px)]:static lg:top-[104px] lg:mx-0">
        <CakePreview design={draft} byId={byId} partial className="h-[36svh] min-h-[200px] border-b border-white/10 lg:h-[min(680px,calc(100vh-150px))] lg:rounded-[2rem] lg:border">
          <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-wrap items-start justify-between gap-2">
            <span className="rounded-full bg-black/60 px-3 py-1.5 text-[13px] font-medium text-white" role="status">{count.pieces > 0 && <b className="font-semibold">{count.pieces} ədəd · </b>}{status}</span>
          </div>
          {tooMany && (
            <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-center">
              <div className="max-w-sm">
                <p className="text-sm text-white">{fit?.text ?? `“${typeName(draft)}” ən çoxu ${range.max} ədəd götürür, seçiminiz ${count.pieces} ədəddir.`}</p>
                {fit?.suggest && <button type="button" className="btn-primary mt-4 min-h-[44px]" onClick={() => setDraft({ type: fit.suggest!, shape: fit.suggest === 'custom' ? 'heart' : 'round' })}>“{TYPE_INFO[fit.suggest].name}” seç</button>}
              </div>
            </div>
          )}
        </CakePreview>
      </div>

      <div ref={panel} className="min-w-0">
        <Progress step={step} onPick={go} reach={problem ? problem.step : 5} />
        <div className="card mt-4 p-4 md:p-6">
          {step === 1 && <TypeStep d={draft} set={setDraft} config={config} byId={byId} />}
          {step === 2 && <RollStep d={draft} options={options} setQty={setQty} config={config} count={count} />}
          {step === 3 && <DesignStep d={draft} set={setDraft} config={config} />}
          {step === 4 && <DetailStep d={draft} set={setDraft} config={config} tried={tried} />}
          {step === 5 && <ReviewStep d={draft} byId={byId} config={config} go={go} />}
          {step !== 5 && fit && !tooMany && step >= 2 && (
            <p role="alert" className="mt-4 rounded-xl bg-shu/10 p-3 text-sm text-ivory">
              {fit.text}
              {fit.suggest && <button type="button" className="ml-1 font-semibold text-sushi underline underline-offset-4" onClick={() => setDraft({ type: fit.suggest!, shape: fit.suggest === 'custom' ? 'heart' : 'round' })}>Dəyiş</button>}
            </p>
          )}
          {tried && blocked && <p role="alert" className="mt-4 rounded-xl bg-shu/15 p-3 text-sm font-medium text-ivory">{blocked.text}{blocked.step < step && <button type="button" className="ml-2 font-semibold text-sushi underline underline-offset-4" onClick={() => go(blocked.step)}>Düzəlt</button>}</p>}
          <p className="mt-5 text-xs leading-relaxed text-ivory-400">
            3D görünüş təxminidir: rolların modelləri illüstrasiyadır, hazır tort əl ilə yığılır və bir qədər fərqlənə bilər.
            {count.hasSet && ' Setin tərkibi görünüşdə təxmini göstərilir.'} Restoran düzülüşü və tarixi təsdiqləyir.
          </p>
        </div>

        {/* phone bar: price and the next step are always one tap away. Sticky, because the page wrapper is animated and would capture a fixed element */}
        <div className="pb-safe sticky bottom-0 z-40 -mx-4 mt-4 border-t border-ivory/10 bg-ink px-4 pt-3 lg:hidden">
          <div className="flex items-center gap-2 pb-3">
            <div className="min-w-0 flex-1"><PriceNote price={price} small /></div>
            {step > 1 && <button type="button" aria-label="Əvvəlki addım" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-ivory/20 text-lg" onClick={() => go(step - 1)}>←</button>}
            <button type="button" className="btn-primary min-h-[48px] !px-5" onClick={next}>{cta}</button>
          </div>
        </div>

        {/* desktop bar */}
        <div className="card mt-4 hidden items-center justify-between gap-4 p-5 lg:flex">
          <PriceNote price={price} />
          <div className="flex gap-2">
            {step > 1 && <button type="button" className="btn-ghost min-h-[48px]" onClick={() => go(step - 1)}>Geri</button>}
            <button type="button" className="btn-primary min-h-[48px]" onClick={next}>{cta}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PriceNote({ price, small }: { price: ReturnType<typeof priceCake>; small?: boolean }) {
  if (!price.products) return <p className="text-xs leading-snug text-ivory-400 md:text-sm">Məhsullar + {money(price.fee)} hazırlanma haqqı</p>;
  return (
    <div>
      <AnimatedPrice value={price.total} className={cx('font-display font-bold text-ivory', small ? 'text-xl' : 'text-3xl')} />
      <p className="text-[11px] leading-snug text-ivory-400 md:text-xs">{money(price.fee)} hazırlanma daxil{price.decorationTotal > 0 && `, bəzək ${money(price.decorationTotal)}`}</p>
    </div>
  );
}

function Progress({ step, onPick, reach }: { step: number; onPick: (n: number) => void; reach: number }) {
  return (
    <ol className="mt-4 grid grid-cols-5 gap-1.5 lg:mt-0" aria-label="Addımlar">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const open = n <= Math.max(step, reach);
        return (
          <li key={s}>
            <button type="button" disabled={!open} aria-current={n === step ? 'step' : undefined} onClick={() => onPick(n)} className="block w-full pb-1 pt-2 text-left disabled:cursor-default">
              <span className={cx('block h-1 rounded-full', n <= step ? 'bg-sushi' : 'bg-ivory/15')} />
              <span className={cx('mt-2 block truncate text-xs md:text-[13px]', n === step ? 'font-semibold text-ivory' : 'text-ivory-400')}>{s}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

const Title = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-4">
    <h2 className="font-display text-xl font-bold md:text-2xl">{children}</h2>
    {sub && <p className="mt-1 text-sm text-ivory-400">{sub}</p>}
  </div>
);
const pickCls = (on: boolean) => cx('rounded-2xl border text-left transition-colors', on ? 'border-sushi bg-sushi/10' : 'border-ivory/15 hover:border-ivory/40');

function Pick({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={cx(pickCls(on), 'min-h-[48px] px-4 py-2.5 text-sm font-medium', className)}>{children}</button>;
}

type StepProps = { d: CakeDesign; set: (d: Partial<CakeDesign>) => void; config: CakeConfig };

/** Sample selections, only for drawing the small examples of each type. */
const SAMPLE = { a: { pieces: 1, visual: 'philadelphia', category: 'rolls', name: '' }, b: { pieces: 1, visual: 'hot-crab', category: 'rolls', name: '' }, c: { pieces: 1, visual: 'maki', category: 'rolls', name: '' } } as unknown as Record<string, Product>;
const sampleItems = (n: number) => [['a', Math.ceil(n / 3)], ['b', Math.ceil((n - Math.ceil(n / 3)) / 2)], ['c', n - Math.ceil(n / 3) - Math.ceil((n - Math.ceil(n / 3)) / 2)]].map(([productId, qty]) => ({ productId: String(productId), qty: Number(qty) }));

function TypeStep({ d, set, config }: StepProps & { byId: Record<string, Product> }) {
  return (
    <>
      <Title sub="Düzülüşü sonra da dəyişə bilərsiniz.">Tort növünü seçin</Title>
      <div className="grid grid-cols-2 gap-3">
        {config.types.filter((t) => t.on).map((t) => {
          const shape = t.id === 'custom' ? (d.type === 'custom' ? d.shape : 'heart') : 'round';
          const r = typeRange(t.id, shape, config);
          const on = d.type === t.id;
          return (
            <button key={t.id} type="button" aria-pressed={on} onClick={() => set({ type: t.id, shape })} className={cx(pickCls(on), 'p-3')}>
              <CakePlan design={{ ...d, type: t.id, shape, pattern: 'rings', items: sampleItems(Math.min(r.max, Math.max(r.min, t.id === 'large' ? 90 : 60))) }} byId={SAMPLE} className="mx-auto w-full max-w-[150px]" title={`${TYPE_INFO[t.id].name}: nümunə sxem`} />
              <span className="mt-2 block text-[15px] font-semibold leading-tight">{TYPE_INFO[t.id].name}</span>
              <span className="mt-1 block text-xs text-ivory-400">{TYPE_INFO[t.id].sub}. {r.min}–{r.max} ədəd</span>
            </button>
          );
        })}
      </div>
      {d.type === 'custom' && (
        <div className="mt-4">
          <p className="label">Forma</p>
          <div className="grid grid-cols-2 gap-3">{(['heart', 'square'] as const).map((s) => <Pick key={s} on={d.shape === s} onClick={() => set({ shape: s })}>{SHAPE_NAME[s]}</Pick>)}</div>
        </div>
      )}
      <p className="mt-4 text-xs text-ivory-400">Sxemlər yuxarıdan görünüşdür.</p>
    </>
  );
}

function RollStep({ d, options, setQty, config, count }: { d: CakeDesign; options: Product[]; setQty: (id: string, q: number) => void; config: CakeConfig; count: ReturnType<typeof countCake> }) {
  const rolls = options.filter((p) => p.category === 'rolls'), sets = options.filter((p) => p.category === 'sets');
  const [tab, setTab] = useState<'rolls' | 'sets'>(count.hasSet && !count.rolls ? 'sets' : 'rolls');
  const list = tab === 'rolls' ? rolls : sets;
  const pct = count.hasSet ? 100 : Math.min(100, (count.rolls / config.min_rolls) * 100);
  return (
    <>
      <Title>Rolları seçin</Title>
      <div className="rounded-2xl border border-ivory/10 p-3">
        <p className="text-sm font-medium">{minimumText(config, sets.length > 0)}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ivory/10" role="progressbar" aria-valuemin={0} aria-valuemax={config.min_rolls} aria-valuenow={Math.min(count.rolls, config.min_rolls)} aria-label="Minimum sifariş">
          <div className={cx('h-full rounded-full', count.enough ? 'bg-leaf' : 'bg-sushi')} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-[13px] text-ivory-200" role="status">
          {count.enough ? `Tamamdır: ${count.pieces} ədəd seçilib.` : `${count.rolls ? `${count.rolls} roll (${count.pieces} ədəd) seçilib. ` : ''}Daha ${count.missingRolls} roll əlavə edin${sets.length ? ` və ya ${config.min_set_pieces}+ ədədlik bir set seçin` : ''}.`}
        </p>
      </div>
      {sets.length > 0 && rolls.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Məhsul növü">
          <Pick on={tab === 'rolls'} onClick={() => setTab('rolls')} className="text-center">Rollar ({rolls.length})</Pick>
          <Pick on={tab === 'sets'} onClick={() => setTab('sets')} className="text-center">Setlər, {config.min_set_pieces}+ ədəd ({sets.length})</Pick>
        </div>
      )}
      <ul className="mt-3 divide-y divide-ivory/10 lg:max-h-[46vh] lg:overflow-y-auto lg:pr-1">
        {list.map((p) => {
          const q = d.items.find((i) => i.productId === p.id)?.qty ?? 0;
          return (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[var(--plate)]"><ProductImage product={p} sizes="56px" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold leading-tight">{p.name}</p>
                <p className="mt-0.5 text-[13px] text-ivory-400"><span className="font-medium text-ivory">{money(unitPrice(p))}</span> · {p.pieces} ədəd</p>
                {p.description.trim() && <p className="mt-0.5 line-clamp-2 text-xs text-ivory-400">{p.description}</p>}
              </div>
              {q ? <Qty value={q} onChange={(v) => setQty(p.id, v)} /> : <button type="button" onClick={() => setQty(p.id, 1)} aria-label={`${p.name} torta əlavə et`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sushi text-2xl leading-none text-ink">+</button>}
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="py-6 text-center text-sm text-ivory-400">Bu bölmədə tort üçün məhsul yoxdur.</p>}
      {list.some((p) => !hasPhoto(p)) && <p className="mt-2 text-xs text-ivory-400">Fotosu olmayan məhsullar illüstrasiya ilə göstərilir.</p>}
    </>
  );
}

function DesignStep({ d, set, config }: StepProps) {
  const applyTheme = (id: CakeTheme) => {
    const t = THEMES[id];
    set({
      theme: id,
      ...(config.bases.some((b) => b.id === t.base && b.on) ? { base: t.base } : {}),
      ...(config.plates.some((b) => b.id === t.plate && b.on) ? { plate: t.plate } : {}),
    });
  };
  const decorations = config.decorations.filter((x) => x.on);
  return (
    <div className="space-y-6">
      <div>
        <Title>Dizaynı seçin</Title>
        <p className="label">Düzülüş</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{PATTERNS.map((p) => <Pick key={p.id} on={d.pattern === p.id} onClick={() => set({ pattern: p.id as CakePattern })} className="text-center">{p.name}</Pick>)}</div>
      </div>
      <div>
        <p className="label">Üslub</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(Object.keys(THEMES) as CakeTheme[]).map((k) => <Pick key={k} on={d.theme === k} onClick={() => applyTheme(k)} className="text-center">{THEMES[k].name}</Pick>)}</div>
      </div>
      <div>
        <p className="label">Altlığın rəngi</p>
        <div className="grid grid-cols-2 gap-2">
          {config.bases.filter((b) => b.on).map((b) => (
            <Pick key={b.id} on={d.base === b.id} onClick={() => set({ base: b.id })} className="flex items-center gap-3">
              <span className="h-6 w-6 shrink-0 rounded-full border border-ivory/25" style={{ background: BASES[b.id].color }} />{BASES[b.id].name}
            </Pick>
          ))}
        </div>
      </div>
      <div>
        <p className="label">Boşqab</p>
        <div className="grid grid-cols-3 gap-2">{config.plates.filter((b) => b.on).map((b) => <Pick key={b.id} on={d.plate === b.id} onClick={() => set({ plate: b.id })} className="!px-2 text-center">{PLATE_NAME[b.id]}</Pick>)}</div>
      </div>
      {decorations.length > 0 && (
        <div>
          <p className="label">Bəzəklər (istəyə görə)</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {decorations.map((x) => {
              const on = d.decorations.includes(x.id);
              return (
                <Pick key={x.id} on={on} onClick={() => set({ decorations: on ? d.decorations.filter((y) => y !== x.id) : [...d.decorations, x.id] })} className="flex items-center justify-between gap-3">
                  <span>{on ? '✓ ' : ''}{x.name}</span><span className="whitespace-nowrap text-ivory-400">{Number(x.price) ? `+${money(Number(x.price))}` : 'pulsuz'}</span>
                </Pick>
              );
            })}
          </div>
          {decorations.some((x) => !DRAWN[x.id] && d.decorations.includes(x.id)) && <p className="mt-2 text-xs text-ivory-400">{decorations.filter((x) => !DRAWN[x.id] && d.decorations.includes(x.id)).map((x) => x.name).join(', ')}: sifarişə yazılır, amma şəkildə görünmür.</p>}
        </div>
      )}
    </div>
  );
}

function DetailStep({ d, set, config, tried }: StepProps & { tried: boolean }) {
  const min = bakuDay(config.lead_days), max = bakuDay(config.max_days);
  const badDate = tried && (!d.date || d.date < min || d.date > max);
  return (
    <div className="space-y-5">
      <Title sub="Ad, telefon və ünvanı sifarişi rəsmiləşdirəndə yazacaqsınız.">Tədbir haqqında</Title>
      <div>
        <p className="label">Münasibət *</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{OCCASIONS.map((o) => <Pick key={o.id} on={d.occasion === o.id} onClick={() => set({ occasion: o.id })} className="!px-3">{o.name}</Pick>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className="label" htmlFor="cake-date">Tarix *</label>
          <input id="cake-date" type="date" min={min} max={max} value={d.date} onChange={(e) => set({ date: e.target.value })} aria-invalid={badDate || undefined} aria-describedby="cake-date-note" className={cx('input min-h-[50px] min-w-0 !px-3', badDate && '!border-shu')} />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="cake-time">Çatdırılma saatı</label>
          <input id="cake-time" type="time" value={d.time} onChange={(e) => set({ time: e.target.value })} className="input min-h-[50px] min-w-0 !px-3" />
        </div>
      </div>
      <p id="cake-date-note" className={cx('!mt-2 text-[13px]', badDate ? 'font-medium text-red-300' : 'text-ivory-400')}>
        Ən tezi {azDate(min)}. Tarix və saat istəkdir: restoran sizinlə əlaqə saxlayıb təsdiqləyəcək.
      </p>
      {config.inscription.on && (
        <div>
          <label className="label" htmlFor="cake-text">Tortun yazısı</label>
          <input id="cake-text" className="input" maxLength={config.inscription.max} value={d.inscription} onChange={(e) => set({ inscription: e.target.value })} placeholder="Məs.: Ad günün mübarək, Aysel!" />
          <p className="mt-1.5 text-xs text-ivory-400">{d.inscription.length}/{config.inscription.max} simvol{config.decorations.some((x) => x.id === 'lettering' && x.on) && !d.decorations.includes('lettering') && d.inscription.trim() ? '. Görünüşdə yazını görmək üçün dizaynda “Yazı lövhəsi” seçin.' : ''}</p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="cake-notes">Xüsusi istəklər</label>
        <textarea id="cake-notes" rows={3} maxLength={500} className="input resize-none" value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Allergiya, düzülüş və ya digər istəklər" />
      </div>
    </div>
  );
}

function ReviewStep({ d, byId, config, go }: { d: CakeDesign; byId: Record<string, Product>; config: CakeConfig; go: (n: number) => void }) {
  const p = priceCake(d, byId, config);
  const other = useCart((s) => s.lines.some((l) => l.type === 'cake' && l.design.ref !== d.ref));
  const rows: [string, string, number][] = [
    ['Növ', typeName(d), 1],
    ['Düzülüş', PATTERNS.find((x) => x.id === d.pattern)!.name, 3],
    ['Üslub', THEMES[d.theme].name, 3],
    ['Altlıq və boşqab', `${BASES[d.base].name}, ${PLATE_NAME[d.plate].toLowerCase()}`, 3],
    ['Münasibət', occasionName(d.occasion), 4],
    ['Tarix', d.date ? `${azDate(d.date)}${d.time ? `, saat ${d.time}` : ''}` : 'seçilməyib', 4],
    ...(d.inscription.trim() ? [['Yazı', `“${d.inscription.trim()}”`, 4] as [string, string, number]] : []),
    ...(d.notes.trim() ? [['İstəklər', d.notes.trim(), 4] as [string, string, number]] : []),
  ];
  return (
    <>
      <Title>Tortunuzu yoxlayın</Title>
      <dl className="divide-y divide-ivory/10 text-sm">
        {rows.map(([k, v, s]) => (
          <div key={k} className="flex items-center gap-3 py-1.5">
            <dt className="w-28 shrink-0 text-ivory-400">{k}</dt>
            <dd className="min-w-0 flex-1 break-words font-medium">{v}</dd>
            <button type="button" className="min-h-[40px] px-1 text-[13px] font-semibold text-sushi underline underline-offset-4" aria-label={`${k}: dəyiş`} onClick={() => go(s)}>Dəyiş</button>
          </div>
        ))}
      </dl>
      <h3 className="mt-6 font-display text-lg font-bold">Qiymət</h3>
      <ul className="mt-2 space-y-1.5 text-sm">
        {d.items.map((i) => byId[i.productId] && <li key={i.productId} className="flex justify-between gap-3"><span>{byId[i.productId].name} × {i.qty}</span><span className="whitespace-nowrap">{money(unitPrice(byId[i.productId]) * i.qty)}</span></li>)}
        <li className="flex justify-between gap-3 border-t border-ivory/10 pt-2 text-ivory-200"><span>Məhsullar</span><span>{money(p.products)}</span></li>
        <li className="flex justify-between gap-3 text-ivory-200"><span>Sushi tortun hazırlanması</span><span>{money(p.fee)}</span></li>
        {p.decorations.map((x) => <li key={x.id} className="flex justify-between gap-3 text-ivory-200"><span>{x.name}</span><span>{money(x.price)}</span></li>)}
        <li className="flex items-baseline justify-between gap-3 border-t border-ivory/10 pt-2"><span className="font-semibold">Cəmi</span><span className="font-display text-2xl font-bold">{money(p.total)}</span></li>
      </ul>
      <p className="mt-2 text-xs text-ivory-400">Çatdırılma haqqı ərazi seçiləndə əlavə olunur.</p>
      {other && <p className="mt-4 rounded-xl bg-shu/10 p-3 text-sm">Səbətdə artıq bir sushi tort var. Bir sifarişdə bir tort olur: bu tort onu əvəz edəcək.</p>}
    </>
  );
}
