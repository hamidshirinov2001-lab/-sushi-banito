# Sushi Banito — interaktiv 3D sushi sifariş saytı

**Sushi Banito (Bakı)** üçün premium sushi çatdırılması saytı. Saytda kodla yaradılmış 3D hero bölməsi, interaktiv 3D qutu qurucusu, menyu, səbət, sifarişin rəsmiləşdirilməsi, WhatsApp ilə sifariş, Supabase backend və CRM ilə analitikası olan admin panel var.
Əsas dil: **Azərbaycan dili**. Rus və ingilis dillərini əlavə etmək üçün struktur hazırdır.

İngiliscə versiya: `README.en.md`.

---

## 1. Funksiyalar

**Sayt (müştəri tərəfi)**
- Tam ekran 3D hero (React Three Fiber). Qırmızı lak qapaqlı premium qara qutu GSAP animasiyası ilə açılır. Rollar içindən qalxıb havada üzür, kamera siçanı izləyir, səhifəni sürüşdürdükcə kamera bucağı dəyişir. Rolun üzərinə gələndə adı görünür, kliklədikdə həmin menyu kateqoriyası açılır.
- **Kodla yaradılmış real görünüşlü sushi**: düyü dənələrinin teksturası, yağ xətləri olan qızılbalıq, tobiko, tempura qabığı, nori, avokado, parlaq unagi və spaysi souslar, küncüt və yaşıl soğan. Modellər: Philadelphia, California, Cheese, isti krab, isti toyuq, isti qızılbalıq, krevet tempura, Dragon, maki, sushi burger, içkilər, soya sousu, vasabi və zəncəfil. Heç bir hazır 3D fayl yükləmək lazım deyil.
- **3D sushi qutusu qurucusu** (`/builder`). Solda kateqoriya menyusu, ortada canlı 3D qutu (parçalar qutuya düşür, silinəndə animasiya ilə qalxır), sağda sifariş xülasəsi: say, silmə düyməsi, əlavələr (soya, vasabi, zəncəfil, sous — seçiləndə qutuda da görünür), cəmi parça sayı və dərhal yenilənən qiymət. Qutunu fırlatmaq və yaxınlaşdırmaq olar (toxunuşla da). Mobildə 3D qutu yuxarıda sabit qalır, aşağıda yapışqan cəm paneli və açılan xülasə pəncərəsi var.
- Admin paneldən real fotolar yüklənənə qədər məhsul şəkilləri **3D modellərdən avtomatik yaradılır**.
- Menyu (`/menu`): axtarış, kateqoriya filtri, qiymətə və ya parça sayına görə sıralama, bestseller filtri, məhsul pəncərəsi, seçilmişlər (`/favorites`), son baxılanlar, 3D əyilmə effektli kartlar.
- Xüsusi setlər bölməsi: Bestseller / Populyar / Yeni / Xüsusi təklif nişanları ilə.
- Səbət paneli: sayı dəyişmək, məhsulu silmək, çatdırılma ərazisinin haqqı, promo kodlar, avtomatik hesablanan məbləğ.
- Sifarişin rəsmiləşdirilməsi: ad, telefon (Azərbaycan nömrəsi kimi yoxlanılır), ünvan, bina/mənzil, çatdırılma ərazisi, filial, qeydlər.
- **WhatsApp ilə sifariş**: +994 51 975 90 38 nömrəsinə düzgün kodlanmış mesaj gedir. Mesajda müştəri məlumatları, məhsullar, saylar, cəmi parça, məhsulların məbləği, endirim, çatdırılma haqqı və yekun məbləğ olur.
- Filiallar (Həzi Aslanov, Yasamal): ünvan, əlaqə, iş saatları, çatdırılma əhatəsi və açıq/bağlı vəziyyəti.
- Çatdırılma ərazisi yoxlayıcısı: tapşırıqdakı 38 ərazi və qiymətləri.
- Səhifələr arası keçid animasiyası, yüklənmə ekranı, bildirişlər, boş səbət dizaynı, sifariş uğur ekranı, mobil alt menyu.
- Ehtiyat variantlar: WebGL olmayan cihazlarda SVG təsvirlər göstərilir, "azaldılmış hərəkət" ayarına riayət olunur, mobildə 3D yüngülləşdirilir, hero bölməsi ekrandan çıxanda render dayanır.
- SEO: səhifə başlıqları və təsvirləri, sosial şəbəkə önizləmə şəkli, Restaurant JSON-LD, `sitemap.xml`, `robots.txt`, web manifest, yerli açar sözlər.

**Backend və admin panel** (`/admin`, Supabase tələb olunur)
- Supabase Auth ilə giriş. Yalnız `admins` cədvəlində olan istifadəçilər daxil ola bilir (Row Level Security ilə qorunur).
- **Sifarişlər**: yeni / aktiv / tamamlanmış / ləğv edilmiş; statusu dəyişmək, müştəri məlumatları, tarixə və filiala görə filtr, CSV ixracı, yeni sifarişdə canlı səs siqnalı (Realtime).
- **Məhsullar**: əlavə etmək, redaktə etmək, silmək; Supabase Storage-a foto yükləmək; qiymət, promo qiymət, tərkib, kateqoriya, nişanlar, bestseller, qurucuda görünmə, aktiv/gizli.
- **Müştərilər / CRM**: müştəri bazası, sifariş sayı, ümumi xərc, orta çek, ilk və son sifariş tarixi, sifarişlər arası orta gün sayı. Seqmentlər: yeni / qayıdan / sadiq / passiv (həddləri özünüz təyin edirsiniz). **Kampaniyalar**: seçilmiş seqmentdəki hər müştəri üçün fərdi WhatsApp linki yaranır, kampaniya bazada saxlanılır və CSV kimi yüklənə bilər. Mesajlar avtomatik göndərilmir — hər birini özünüz göndərirsiniz.
- **Analitika**: bu gün / 7 gün / 30 gün gəliri, sifariş sayı, orta çek, unikal müştərilər, günlük/həftəlik/aylıq qrafik, ən populyar məhsullar, filiallar üzrə gəlir.
- **Çatdırılma əraziləri**: ad və qiyməti dəyişmək, aktiv/deaktiv etmək, əlavə etmək və ya silmək.
- **Filiallar**: bütün məlumatları redaktə etmək, sifariş qəbulunu açıb-bağlamaq.
- **Promo kodlar**: faiz və ya sabit məbləğ, minimum sifariş, bitmə tarixi, aktiv/deaktiv.
- **Məlumat importu**: bir kliklə `src/data` qovluğundakı başlanğıc kataloqu bazaya yükləmək.

**Şəffaflıq**
- Supabase qoşulmadan sayt tam işləyir, amma sifarişlər **yalnız WhatsApp ilə** gedir və uğur ekranında bu açıq yazılır.
- Supabase qoşulduqda sifarişlər `place_order` funksiyası ilə bazaya yazılır. Bu funksiya **bütün qiymətləri, çatdırılma haqqını və endirimi serverdə yenidən hesablayır**, ona görə qiyməti brauzerdə dəyişmək mümkün deyil. Sifariş nömrəsi WhatsApp mesajında görünür.
- Təsdiqlənməmiş qiymət və məlumatlar `isPlaceholder` ilə işarələnib və təsdiqlənənə qədər kiçik **"nümunə"** nişanı göstərir.

---

## 2. Texnologiyalar
Next.js 16 (App Router, static export) · React 19 · TypeScript · Tailwind CSS · Three.js · React Three Fiber · Drei · GSAP · Framer Motion · Zustand (səbət və seçilmişlər yadda saxlanılır) · Supabase (PostgreSQL, Auth, Storage, Realtime).

## 3. Layihənin quruluşu
```
src/
  app/                 səhifələr: / menu builder checkout success favorites admin + SEO faylları
  components/three/    kodla yaradılmış sushi (sushi.ts, textures.ts), qutu, hero və qurucu səhnələri, şəkillər
  components/sections/ ana səhifə bölmələri, menyu, sifarişin rəsmiləşdirilməsi
  components/builder/  3D qutu qurucusunun interfeysi
  components/admin/    admin panel: Sifarişlər, Məhsullar, Müştərilər (CRM), Analitika, Parametrlər
  components/ui/       başlıq, alt menyu, səbət paneli, məhsul kartı, məhsul pəncərəsi…
  data/                ★ REDAKTƏ OLUNUR: products.ts, categories.ts, delivery.ts (ərazilər, filiallar, promo), site.ts
  i18n/                az.ts lüğəti (sonra ru.ts / en.ts əlavə edin)
  lib/                 qiymət hesablaması, WhatsApp mesajı, Supabase client, çeviricilər, tiplər
  store/               Zustand: səbət, kataloq, interfeys
supabase/schema.sql    verilənlər bazası sxemi, RLS qaydaları, RPC funksiyaları, foto yaddaşı
```

## 4. Verilənlər bazası (`supabase/schema.sql`)
| Cədvəl | Təyinatı |
|---|---|
| `products` | kataloq (id, ad, kateqoriya, parça sayı, qiymət, promo qiymət, tərkib[], şəkil, 3D vizual, nişanlar[], bestseller, aktiv, qurucuda, sıra, təsdiqlənməyib) |
| `delivery_zones` | id, ad, çatdırılma haqqı, aktiv, sıra |
| `branches` | id, ad, ünvan, telefon, whatsapp, iş saatları, əhatə, ərazilər[], açıq/bağlı |
| `promo_codes` | kod, növ (faiz/sabit), dəyər, minimum sifariş, aktiv, bitmə tarixi |
| `customers` | id, telefon (unikal), ad, son ünvan |
| `orders` | sifariş nömrəsi, müştəri, ünvan, ərazi, filial, məhsullar, endirim, çatdırılma, yekun, parça sayı, status, qeyd, promo kod |
| `order_items` | sifariş, məhsul, ad, say, vahid qiymət, parça, məbləğ, qrup (öz qutum) |
| `campaigns` | CRM kampaniyaları (seqment, passivlik günləri, mesaj, promo, alıcı sayı) |
| `admins` | `/admin`-ə daxil ola bilən Supabase istifadəçiləri |
| `settings` | gələcək parametrlər üçün açar/dəyər |
| görünüş `customer_stats` | sifariş sayı, ümumi xərc, orta çek, ilk/son sifariş, sifarişlər arası orta gün |
| funksiya `place_order(payload)` | sifarişi yoxlayır və serverdə qiymət hesablayaraq saxlayır (hamı çağıra bilər) |
| funksiya `check_promo(code, subtotal)` | promo kodu cədvəli açmadan yoxlayır |

## 5. Quraşdırma
```bash
npm install
cp .env.example .env.local     # dəyərləri doldurun (aşağıya baxın)
npm run dev                    # http://localhost:3000
```

### Supabase (sifariş bazası və admin panel üçün lazımdır)
1. supabase.com-da layihə yaradın.
2. SQL Editor → **`supabase/schema.sql`** faylını yapışdırıb işə salın.
3. Authentication → Users → **Add user** (sahibkarın e-poçtu və şifrəsi).
4. SQL Editor-da:
   ```sql
   insert into public.admins (user_id, email)
   select id, email from auth.users where email = 'owner@example.com';
   ```
5. Layihənin URL-ini və anon açarını `.env.local` faylına yazın, saytı yenidən başladın, **/admin** səhifəsini açıb daxil olun, sonra **Məlumat importu → Yalnız yeniləri yüklə** düyməsini basın.
6. Admin paneldə real qiymətləri, tərkibləri, filial ünvanlarını və iş saatlarını təsdiqləyin və "Qiymət təsdiqlənməyib" işarəsini götürün.

## 6. Mühit dəyişənləri
| Dəyişən | Vacibdir | Təsviri |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | backend/admin üçün | Supabase layihəsinin ünvanı |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | backend/admin üçün | Supabase anon (açıq) açarı. Təhlükəsizliyi RLS qaydaları təmin edir. |
| `NEXT_PUBLIC_SITE_URL` | tövsiyə olunur | məsələn `https://banitosushi.az` (SEO, sitemap, önizləmə şəkli) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | istəyə görə | standart `994519759038` |
| `NEXT_PUBLIC_SHOW_PLACEHOLDER_BADGES` | istəyə görə | `false` olduqda "nümunə" nişanları gizlənir |

Supabase-in **service_role** açarını heç vaxt bu tətbiqə yazmayın.

## 7. Yayımlama
**Vercel (tövsiyə olunur)**
1. Layihəni GitHub-a yükləyin, sonra vercel.com → New Project → layihəni import edin.
2. Yuxarıdakı mühit dəyişənlərini əlavə edin → Deploy.
3. Project → Domains bölməsində domeninizi (məsələn banitosushi.az) qoşun və `NEXT_PUBLIC_SITE_URL` dəyərini yeniləyin.
4. Supabase → Authentication → URL Configuration bölməsində Site URL olaraq domeninizi yazın.

**İstənilən statik hostinq (Netlify, Cloudflare Pages, cPanel)**
`STATIC_EXPORT=1 npm run build` əmri `out/` qovluğunda tam statik sayt yaradır. Admin panel və Supabase brauzerdə işlədiyi üçün bu variantda da işləyir.

## 8. Admin panelsiz məzmunu redaktə etmək
- Məhsullar: `src/data/products.ts`
- Kateqoriyalar: `src/data/categories.ts`
- Ərazilər, filiallar, promo kodlar: `src/data/delivery.ts`
- Təkliflər və telefon nömrəsi: `src/data/site.ts`
- Mətnlər: `src/i18n/az.ts`

## 9. Rus / ingilis dilini əlavə etmək
`src/i18n/az.ts` faylını `ru.ts` / `en.ts` adı ilə kopyalayın (açarlar eyni qalır), onu `src/i18n/index.ts` faylında qeydiyyata alın və dili cookie və ya URL hissəsinə görə seçin.

## Sənədlər

- [docs/customer-accounts.md](docs/customer-accounts.md) — qonaq sifarişi, bu cihazdakı tarixçə və gələcək hesab planı
- [docs/device-testing.md](docs/device-testing.md) — iPhone / Android / kompüter üçün əl ilə test siyahısı
