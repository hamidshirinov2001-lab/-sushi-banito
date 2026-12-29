'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';

export default function SuccessPage() {
  const t = useT();
  const last = useUI((s) => s.lastOrder);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  if (!last)
    return (
      <div className="container-x grid min-h-[70vh] place-items-center pt-28 text-center">
        <div>
          <h1 className="font-display text-3xl">Aktiv sifariş yoxdur</h1>
          <Link href="/menu" className="btn-primary mt-6">{t.nav.menu}</Link>
        </div>
      </div>
    );

  return (
    <div className="container-x grid min-h-[80vh] place-items-center pt-28">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="card w-full max-w-xl p-8 text-center md:p-12">
        <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.2 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-sushi font-jp text-3xl text-ink shadow-glow">
          謝
        </motion.div>
        <h1 className="h-display mt-6 text-4xl">{t.success.title}</h1>
        {last.orderNumber && <p className="mt-2 font-display text-2xl text-sushi">№ {last.orderNumber}</p>}
        <p className="mt-4 text-ivory-200">{t.success.sub}</p>
        <p className={`mt-4 rounded-xl p-3 text-sm ${last.saved ? 'bg-emerald-500/10 text-emerald-300' : 'bg-leaf/10 text-leaf-300'}`}>
          {last.saved ? `✓ ${t.success.saved}` : t.success.notSaved}
        </p>
        <pre className="mt-6 max-h-56 overflow-auto whitespace-pre-wrap rounded-2xl bg-ink-900 p-4 text-left text-xs text-ivory-400">{last.message.replace(/\*/g, '')}</pre>
        {last.trackToken && <Link href={`/track?t=${last.trackToken}`} className="btn-primary mt-6 w-full">Sifarişi izlə →</Link>}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a href={last.url} target="_blank" rel="noreferrer" className="btn flex-1 bg-[#25D366] text-[#141516] hover:bg-[#2ee077]">{t.success.open}</a>
          <Link href="/" className="btn-ghost flex-1">{t.success.home}</Link>
        </div>
      </motion.div>
    </div>
  );
}
