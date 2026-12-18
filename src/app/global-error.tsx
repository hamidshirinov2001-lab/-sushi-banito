'use client';
/** Last-resort boundary (layout failed): plain HTML, no dependencies. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="az">
      <body style={{ background: '#141516', color: '#fff', fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0, textAlign: 'center', padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 32, marginBottom: 12 }}>Sushi Banito</h1>
          <p style={{ opacity: 0.7 }}>Gözlənilməz xəta baş verdi. Zəhmət olmasa səhifəni yeniləyin.</p>
          <p style={{ marginTop: 24, display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button onClick={() => reset()} style={{ background: '#F67626', color: '#fff', border: 0, borderRadius: 999, padding: '12px 22px', fontWeight: 600 }}>Yenidən cəhd et</button>
            <a href="tel:+994519759038" style={{ color: '#F67626', padding: '12px 0' }}>+994 51 975 90 38</a>
          </p>
        </div>
      </body>
    </html>
  );
}
