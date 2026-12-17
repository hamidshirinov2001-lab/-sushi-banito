import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const alt = 'Sushi Banito — Sushi çatdırılması Bakı';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80, background: 'radial-gradient(circle at 75% 50%, #F67626 0%, #F67626 22%, #900000 23%, #600000 100%)', color: '#F5F0E8' }}>
        <div style={{ display: 'flex', width: 90, height: 90, borderRadius: 90, background: '#F67626', marginBottom: 40 }} />
        <div style={{ fontSize: 34, letterSpacing: 12, color: '#85C868' }}>SUSHI BANITO · SINCE 2019</div>
        <div style={{ fontSize: 96, marginTop: 20 }}>Your Sushi.</div>
        <div style={{ fontSize: 96, color: '#F67626' }}>Your Moment.</div>
        <div style={{ fontSize: 30, marginTop: 30, color: '#BDB3A4' }}>Premium sushi delivery in Baku</div>
      </div>
    ),
    size
  );
}
