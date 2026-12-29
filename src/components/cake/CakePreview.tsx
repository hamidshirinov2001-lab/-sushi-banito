'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { ThreeGuard } from '@/components/three/ThreeGuard';
import { hasWebGL } from '@/components/three/utils';
import { arrange, THEMES, type CakeDesign } from '@/lib/cake';
import { cx } from '@/lib/format';
import type { Product } from '@/lib/types';
import { CakePlan } from './CakePlan';
import type { CakeView } from '@/components/three/CakeScene';

const CakeScene = dynamic(() => import('@/components/three/CakeScene'), { ssr: false });

const VIEWS: { id: CakeView; name: string }[] = [
  { id: 'angle', name: 'Bucaqdan' },
  { id: 'top', name: 'Yuxarıdan' },
  { id: 'side', name: 'Yandan' },
];

/**
 * The cake: a 3D scene where the device can draw it, otherwise (or until it is ready) the same arrangement as a drawing.
 * `partial` also shows a selection that is still too small to be a cake.
 */
export function CakePreview({ design, byId, partial, className, children }: { design: CakeDesign; byId: Record<string, Pick<Product, 'pieces' | 'visual' | 'category' | 'name'>>; partial?: boolean; className?: string; children?: React.ReactNode }) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<{ id: CakeView; n: number }>({ id: 'angle', n: 0 });
  const [zoom, setZoom] = useState(1);
  useEffect(() => setWebgl(hasWebGL()), []);
  // only what changes the arrangement rebuilds it (typing a note must not)
  const key = JSON.stringify([design.type, design.shape, design.pattern, design.items]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plan = useMemo(() => arrange(design, byId, partial), [key, byId, partial]);
  const lookAt = (id: CakeView) => {
    setZoom(1);
    setView((v) => ({ id, n: v.n + 1 }));
  };
  const flat = <CakePlan design={design} byId={byId} partial={partial} className="mx-auto h-full max-h-[620px] w-full p-4 md:p-10" />;
  const three = webgl === true && plan;
  return (
    <div className={cx('relative overflow-hidden', className)} style={{ background: `radial-gradient(ellipse 75% 65% at 50% 58%, ${THEMES[design.theme].glow}, #121113 78%)` }}>
      {(!three || !ready) && <div className="absolute inset-0">{plan ? flat : <EmptyPlate design={design} />}</div>}
      {three && (
        <div className={cx('absolute inset-x-0 bottom-12 top-0 transition-opacity  duration-300 motion-reduce:transition-none', ready ? 'opacity-100' : 'opacity-0')}>
          <ThreeGuard fallback={flat} onFallback={(on) => on && setReady(true)}>
            <CakeScene design={design} layout={plan.layout} pieces={plan.pieces} view={view} zoom={zoom} onReady={() => setReady(true)} />
          </ThreeGuard>
        </div>
      )}
      {three && (
        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 md:inset-x-4 md:bottom-4">
          <div className="flex gap-1 rounded-full bg-black/55 p-1" role="group" aria-label="Baxış bucağı">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view.id === v.id} onClick={() => lookAt(v.id)} className={cx('min-h-[40px] rounded-full px-1.5 text-xs font-medium min-[380px]:px-3', view.id === v.id ? 'bg-white/90 text-[#17171a]' : 'text-white/85')}>{v.name}</button>
            ))}
          </div>
          <div className="flex gap-1 rounded-full bg-black/55 p-1">
            <button type="button" aria-label="Uzaqlaşdır" disabled={zoom <= 0.7} onClick={() => setZoom((z) => Math.max(0.7, z / 1.25))} className="h-10 w-9 rounded-full text-xl text-white disabled:opacity-40 min-[380px]:w-10">−</button>
            <button type="button" aria-label="Yaxınlaşdır" disabled={zoom >= 2.2} onClick={() => setZoom((z) => Math.min(2.2, z * 1.25))} className="h-10 w-9 rounded-full text-xl text-white disabled:opacity-40 min-[380px]:w-10">+</button>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

function EmptyPlate({ design }: { design: CakeDesign }) {
  return (
    <div className="relative grid h-full place-items-center">
      <CakePlan design={{ ...design, items: [] }} byId={{}} className="h-full max-h-[620px] w-full p-4 opacity-80 md:p-10" />
    </div>
  );
}
