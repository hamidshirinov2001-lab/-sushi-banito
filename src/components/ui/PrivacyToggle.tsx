'use client';
import { useEffect, useState } from 'react';
import { useUI } from '@/store/ui';
import { forgetAnalyticsIds } from '@/lib/analytics';

/** Visible, one-click opt-out from anonymous usage counts (no banner, no cookies). */
export function PrivacyToggle() {
  const off = useUI((s) => s.analyticsOff);
  const setOff = useUI((s) => s.setAnalyticsOff);
  const [m, setM] = useState(false);
  useEffect(() => {
    setM(true);
  }, []);
  if (!m) return <span />;
  return (
    <label className="flex cursor-pointer items-center gap-2" title="Yalnız anonim say: cookie, IP və şəxsi məlumat saxlanılmır">
      <input
        type="checkbox"
        className="accent-sushi"
        checked={!off}
        onChange={(e) => {
          setOff(!e.target.checked);
          if (!e.target.checked) forgetAnalyticsIds();
        }}
      />
      Anonim istifadə statistikası (cookie yoxdur)
    </label>
  );
}
