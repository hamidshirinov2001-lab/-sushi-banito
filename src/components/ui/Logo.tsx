/* eslint-disable @next/next/no-img-element */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-shu shadow-[0_0_30px_-6px_rgba(246,118,38,.7)] ring-2 ring-sushi/70">
        <img src="/brand/icon.png" alt="" className="h-9 w-9 object-contain" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-[17px] font-extrabold tracking-[0.06em] text-ivory">SUSHİ BANİTO</span>
          <span className="mt-1 block text-[9px] font-semibold tracking-[0.42em] text-sushi">SUSHİ DELİVERY</span>
        </span>
      )}
    </span>
  );
}
