# Müştəri hesabları — hazırkı vəziyyət və gələcək plan

## 1. İndi necə işləyir (qeydiyyatsız sifariş)

Saytda **müştəri hesabı və giriş yoxdur**. Hər kəs qeydiyyatsız sifariş verir: ad, telefon, ünvan yazır, sifariş serverdə
(`place_order`) yoxlanır, qiymət serverdə hesablanır və filiala göndərilir.

**"Sifarişlərim" səhifəsi (`/orders`) hesab deyil.** O, yalnız *bu brauzerdə* saxlanan siyahıdır:

| Nə saxlanır | Harada | Nə qədər |
|---|---|---|
| Son 20 sifarişin nömrəsi, tarixi, cəmi, səbət tərkibi və izləmə açarı (`track_token`) | Brauzerin `localStorage`-ı (`banito-ui-v1`) | Brauzer təmizlənənə qədər |
| Seçilmişlər, son baxılanlar | Eyni yer | Eyni |

Status hər açılışda serverdən `track_order(token)` ilə canlı oxunur. Token təsadüfi UUID-dir: onu bilməyən başqa
sifarişi görə bilməz. Telefonla axtarış (`/track`) üçün sifariş nömrəsi + telefon lazımdır və sorğu limiti var.

### Məhdudiyyətlər (müştəriyə də belə izah olunur)

- Başqa telefonda və ya başqa brauzerdə tarixçə **görünmür** (sinxronizasiya yoxdur).
- Brauzer məlumatını silmək, gizli rejim və ya "Siyahıdan sil" tarixçəni bu cihazdan silir (sifarişlər serverdə qalır).
- Bonus/sadiqlik balansı, saxlanmış ünvanlar, hesabdan "təkrar sifariş" cihazlar arasında yoxdur.
- Bu siyahı hesab deyil və belə təqdim edilmir: səhifədə "Bu cihazdan verdiyiniz sifarişlər" yazılıb.

## 2. Gələcək: təhlükəsiz müştəri hesabları (hələ tətbiq edilməyib)

Saxta giriş qurulmayıb. Real hesab üçün aşağıdakılar lazımdır; arxitektura indiki sistemlə uyğun qurulub.

### 2.1 Giriş üsulu

Bakıda müştərilər üçün ən təbii üsul **telefon + SMS kodu (OTP)**-dur.
- Supabase Auth telefon girişini dəstəkləyir, amma **SMS provayderi** (Twilio, MessageBird, Vonage və ya yerli
  provayder) qoşulmalı və ödənişlidir. Bu, biznes qərarıdır.
- Alternativ, pulsuz: e-poçtla sehrli link (Supabase Auth-da hazırdır), amma müştərilər telefonu daha çox istifadə edir.
- Admin hesabları ayrıca qalır (`admins` cədvəli, `is_admin()`), müştəri hesabı heç vaxt admin hüququ almır.

### 2.2 Verilənlər bazası (layihə, tətbiq edilməyib)

```sql
-- auth.users ilə bir-bir əlaqə; telefon Supabase Auth-da təsdiqlənir
create table public.customer_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id uuid unique references public.customers(id),   -- mövcud CRM müştərisi ilə birləşmə
  display_name text,
  created_at timestamptz not null default now()
);
create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.customer_accounts(user_id) on delete cascade,
  label text, address text not null, apartment text, zone_id text references public.delivery_zones(id),
  created_at timestamptz not null default now()
);
alter table public.orders add column if not exists user_id uuid references auth.users(id);

-- RLS: hər müştəri yalnız özünü görür
alter table public.customer_accounts enable row level security;
alter table public.customer_addresses enable row level security;
create policy "own account" on public.customer_accounts for select to authenticated using (user_id = auth.uid());
create policy "own addresses" on public.customer_addresses for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own orders" on public.orders for select to authenticated using (user_id = auth.uid());
```

- `place_order` dəyişmir: girişli müştəri üçün əlavə olaraq `user_id = auth.uid()` yazılır; qonaq sifarişi eyni qalır.
- Mövcud CRM (`customers`, telefonla) hesabla telefon təsdiqləndikdən sonra birləşdirilir; təsdiqsiz birləşmə olmur.
- Bu cihazdakı köhnə tarixçə girişdən sonra **yalnız müştəri istəsə** və token-lərlə sübut olunduqda hesaba köçürülür.

### 2.3 Saytda dəyişəcəklər

- `/account`: giriş (telefon → SMS kodu), sifarişlər (serverdən), ünvanlar, çıxış.
- Checkout: girişlidirsə ad/telefon/ünvan avtomatik dolur; qonaq sifarişi **həmişə qalır**.
- Sessiya: Supabase Auth (qısa ömürlü JWT + refresh token), çıxışda bütün cihazlardan çıxmaq seçimi.
- Təhlükəsizlik: OTP üçün sorğu limiti (telefon və IP üzrə), "Leaked password protection" bu üsulda tətbiq olunmur,
  çünki şifrə yoxdur.

### 2.4 Başlamaq üçün lazım olanlar

1. SMS provayderi seçimi və hesabı (aylıq xərc).
2. Məxfilik siyasəti mətni (telefon və ünvan saxlanması).
3. Bundan sonra təxminən 1–2 iş günü: cədvəllər, RLS, `/account`, checkout inteqrasiyası və testlər.
