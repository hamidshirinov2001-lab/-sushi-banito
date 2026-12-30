/* eslint-disable @next/next/no-img-element */
/** `tight`: on phones and tablets only the emblem, when the order number needs the room beside it */
export function Logo({ compact = false, tight = false }: { compact?: boolean; tight?: boolean }) {
  return (
    <span className="flex items-center gap-3 max-[379px]:gap-2">
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-shu shadow-[0_0_30px_-6px_rgba(246,118,38,.7)] ring-2 ring-sushi/70">
        <img src="/brand/icon-108.webp" width={108} height={108} alt={tight ? 'Sushi Banito' : ''} className="h-9 w-9 object-contain" />
      </span>
      {!compact && (
        <span className={`whitespace-nowrap leading-none ${tight ? 'hidden sm:inline md:hidden lg:inline' : ''}`}>
          <span className="block font-display text-[17px] font-extrabold tracking-[0.06em] text-ivory max-[379px]:text-[14px] max-[379px]:tracking-[0.01em]">SUSHİ BANİTO</span>
          <span className="mt-1 block text-[9px] font-semibold tracking-[0.42em] text-sushi max-[379px]:tracking-[0.22em]">SUSHİ DELİVERY</span>
        </span>
      )}
    </span>
  );
}
