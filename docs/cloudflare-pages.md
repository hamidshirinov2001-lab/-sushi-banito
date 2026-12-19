# Cloudflare Pages-ə köçürmə (pulsuz, kommersiya istifadəsinə icazə verilir)

Sayt tam statikdir (`out/` qovluğu), ona görə Cloudflare Pages-də server kodu olmadan işləyir.
Təhlükəsizlik başlıqları `public/_headers` faylındadır (vercel.json ilə eyni qaydalar).

## Layihə ayarları (Workers & Pages → Create → Pages → Connect to Git)
- Repo: `hamidshirinov2001-lab/-sushi-banito`, branch `main`
- Framework preset: **None**
- Build command: `npm run build`
- Build output directory: `out`
- Environment variables (Production və Preview):
  - `STATIC_EXPORT` = `1`
  - `NODE_VERSION` = `22`
  - `NEXT_PUBLIC_SUPABASE_URL` = `https://kpttcgalgkrdpsstgoml.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = (Vercel → Settings → Environment Variables-dən kopyalayın; açıq açardır, RLS ilə qorunur)
  - `NEXT_PUBLIC_SITE_URL` = əvvəlcə `https://<layihə>.pages.dev`, domen bağlananda `https://<domen>.az`
  - `NEXT_PUBLIC_WHATSAPP_NUMBER` = `994519759038`
  - `NEXT_PUBLIC_SHOW_PLACEHOLDER_BADGES` = `true`

## Yoxlama (yerli olaraq edilib)
`npx wrangler pages dev out` ilə: bütün səhifələr, 404, `/menu` → `/menu/` yönləndirməsi, CSP/HSTS/X-Frame-Options
başlıqları, 91 daxili link — xətasız.
