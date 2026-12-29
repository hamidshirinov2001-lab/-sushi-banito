import type { VisualKind } from '@/lib/types';
import { arrange, BASES, type CakeDesign } from '@/lib/cake';
import type { Product } from '@/lib/types';

/** Colours of the outside, the rice and the filling of each kind of roll, seen from above. */
export const LOOK: Partial<Record<VisualKind, [string, string, string]>> = {
  philadelphia: ['#f0834a', '#f5efe2', '#fbf7ec'],
  california: ['#ec6a2c', '#f5efe2', '#a9c65a'],
  cheese: ['#f4ead2', '#f5efe2', '#f08a5a'],
  dragon: ['#8fb648', '#f5efe2', '#7a4a2a'],
  maki: ['#1d2a1b', '#f5efe2', '#f08a5a'],
  'hot-crab': ['#c98a3c', '#f1e6cf', '#d9472f'],
  'hot-chicken': ['#cf9545', '#f1e6cf', '#e8cfa0'],
  'hot-salmon': ['#c57f36', '#f1e6cf', '#f08a5a'],
};
const PLATE: Record<CakeDesign['plate'], [string, string]> = { slate: ['#2a2a2e', '#4a4a50'], ceramic: ['#f3efe7', '#cfc7b8'], wood: ['#b88a5c', '#8a6239'] };

/** The cake from above as a drawing: used where 3D is not available, in the cart and in the admin panel. */
export function CakePlan({ design, byId, className, title, partial }: { design: CakeDesign; byId: Record<string, Pick<Product, 'pieces' | 'visual' | 'category' | 'name'>>; className?: string; title?: string; partial?: boolean }) {
  const a = arrange(design, byId, partial);
  const R = a ? Math.max(a.layout.radius, a.layout.stand?.radius ?? 0) : 3.7;
  const V = R + 0.75;
  const [plate, rim] = PLATE[design.plate];
  const pieces = a ? [...a.pieces].sort((p, q) => p.slot.y - q.slot.y) : [];
  const stand = a?.layout.stand;
  const draw = (tier: 0 | 1) =>
    pieces.filter((p) => p.slot.tier === tier && p.slot.open).map((p, i) => {
      const [coat, rice, fill] = LOOK[p.kind] ?? LOOK.maki!;
      return (
        <g key={i} transform={`translate(${p.slot.x.toFixed(3)} ${p.slot.z.toFixed(3)})`}>
          {p.slot.layer > 0 && <circle r="0.56" cy="0.05" fill="#000" opacity="0.28" />}
          <circle r="0.5" fill={coat} />
          <circle r="0.4" fill={rice} />
          <circle r="0.2" fill="#1d2a1b" />
          <circle r="0.165" fill={fill} />
        </g>
      );
    });
  return (
    <svg viewBox={`${-V} ${-V} ${2 * V} ${2 * V}`} className={className} role="img" aria-label={title ?? 'Tortun yuxarıdan sxemi'}>
      <circle r={R + 0.62} fill={plate} stroke={rim} strokeWidth="0.09" />
      <circle r={R + 0.24} fill={BASES[design.base].color} />
      {draw(0)}
      {stand && <circle r={stand.radius} fill={BASES[design.base].color} stroke="#000" strokeOpacity="0.35" strokeWidth="0.06" />}
      {draw(1)}
    </svg>
  );
}
