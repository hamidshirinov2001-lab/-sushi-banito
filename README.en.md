# Banito Sushi — immersive 3D sushi ordering website

Premium sushi-delivery site for **Banito Sushi (Baku)**. It has a procedural 3D hero, an interactive 3D box builder, a menu, cart and checkout, WhatsApp ordering, a Supabase backend, and an admin dashboard with CRM and analytics.
Primary language: **Azerbaijani**. The i18n structure is ready for Russian and English.

---

## 1. Features

**Storefront**
- Full-screen 3D hero (React Three Fiber). A premium black box with a red-lacquer lid opens with a GSAP animation. Rolls rise from it and float, the camera follows the mouse, and scrolling changes the camera angle. Hover highlights a roll and shows its name; clicking opens that menu category.
- **Procedurally generated, realistic sushi**: rice-grain textures with bump maps, salmon with fat lines, tobiko, tempura crust, nori, avocado, glossy unagi and spicy sauces, sesame and scallion. Models: Philadelphia, California, Cheese, Hot crab, Hot chicken, Hot salmon, Shrimp tempura, Dragon, Maki, sushi burger, drinks, soy, wasabi and ginger. No downloaded assets are needed.
- **3D sushi box builder** (`/builder`). Category menu on the left, live 3D box in the centre (pieces drop in and animate out), order summary on the right with quantities, remove buttons, extras (soy, wasabi, ginger, sauce, which also appear in the box), total pieces and an instantly updated price. You can rotate and zoom the box (including touch). On mobile the 3D box stays pinned at the top, with a sticky total bar and a bottom-sheet summary.
- Product thumbnails are **rendered from the 3D models** until real photos are uploaded in the admin panel.
- Menu (`/menu`): search, category filter, sort by price or pieces, bestseller filter, quick-view modal, favourites (`/favorites`), recently viewed, cards with a 3D tilt effect.
- Signature sets section with Bestseller / Popular / New / Special Offer badges.
- Cart drawer: change quantities, remove items, delivery-zone fee, promo codes, automatic totals.
- Checkout: name, phone (validated for Azerbaijani numbers), address, building/apartment, delivery area, branch, notes.
- **WhatsApp ordering**: a properly URL-encoded message to +994 51 975 90 38 with customer details, items, quantities, total pieces, subtotal, discount, delivery fee and final amount.
- Branches (Həzi Aslanov, Yasamal) with address, contact, hours, coverage and availability.
- Delivery-zone checker with all 38 zones and fees from the brief.
- Page transitions, preloader, toasts, empty-cart state, order-success screen, mobile bottom navigation.
- Fallbacks: SVG illustrations when WebGL is unavailable, reduced motion respected, lighter 3D on mobile, and the hero render pauses when off-screen.
- SEO: metadata, Open Graph image, Restaurant JSON-LD, `sitemap.xml`, `robots.txt`, web manifest, local keywords.

**Backend and admin** (`/admin`, requires Supabase)
- Supabase Auth login. Only users listed in the `admins` table get access, enforced by Row Level Security.
- **Orders**: new / active / completed / cancelled, status changes, customer details, filters by date and branch, CSV export, and a live sound alert for new orders (Realtime).
- **Products**: add, edit and delete; upload photos to Supabase Storage; price, promo price, ingredients, category, badges, bestseller flag, builder visibility, active/hidden.
- **Customers / CRM**: customer database, order count, lifetime spend, average order value, first and last order, average days between orders. Segments: new / returning / loyal / inactive, with configurable thresholds. **Campaigns** for a segment produce a personalised WhatsApp link per customer, are saved to the database, and can be exported to CSV.
- **Analytics**: today / 7 days / 30 days revenue, order count, average order value, unique customers, daily/weekly/monthly chart, top products, revenue by branch.
- **Delivery zones**: edit names and fees, activate or deactivate, add or remove.
- **Branches**: edit all fields, open or close for orders.
- **Promo codes**: percent or fixed, minimum order, expiry date, active flag.
- **Data import**: one click loads the default catalogue from `src/data` into the database.

**Honest by design**
- Without Supabase the site works fully but orders are sent **only via WhatsApp**, and the success screen says so.
- With Supabase, orders go through the `place_order` database function. It **recalculates every price, the delivery fee and the discount on the server**, so prices cannot be changed in the browser. The order number appears in the WhatsApp message.
- Placeholder prices and details are flagged (`isPlaceholder`) and show a small “nümunə” badge until confirmed.

---

## 2. Technology stack
Next.js 16 (App Router, static export) · React 19 · TypeScript · Tailwind CSS · Three.js · React Three Fiber · Drei · GSAP · Framer Motion · Zustand (persisted cart and favourites) · Supabase (PostgreSQL, Auth, Storage, Realtime).

## 3. Project structure
```
src/
  app/                 pages: / menu builder checkout success favorites admin + SEO files
  components/three/    procedural sushi (sushi.ts, textures.ts), box, hero & builder scenes, thumbnails
  components/sections/ homepage sections, menu, checkout
  components/builder/  3D box builder UI
  components/admin/    dashboard: Orders, Products, Customers (CRM), Analytics, Settings
  components/ui/       header, bottom nav, cart drawer, product card, quick view…
  data/                ★ EDITABLE: products.ts, categories.ts, delivery.ts (zones, branches, promos), site.ts
  i18n/                az.ts dictionary (add ru.ts / en.ts later)
  lib/                 pricing, WhatsApp message, Supabase client, mappers, types
  store/               Zustand stores: cart, catalog, ui
supabase/schema.sql    database schema, RLS policies, RPC functions, storage bucket
```

## 4. Database structure (`supabase/schema.sql`)
| Table | Purpose |
|---|---|
| `products` | catalogue (id, name, category, pieces, price, promo_price, ingredients[], image_url, visual, badges[], is_bestseller, active, in_builder, sort, is_placeholder) |
| `delivery_zones` | id, name, fee, active, sort |
| `branches` | id, name, address, phone, whatsapp, hours, coverage, zone_ids[], available |
| `promo_codes` | code, type (percent/fixed), value, min_order, active, expires_at |
| `customers` | id, phone (unique), name, last_address |
| `orders` | order_number, customer, address, zone, branch, subtotal, discount, delivery_fee, total, pieces, status, notes, promo_code |
| `order_items` | order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label (custom box) |
| `campaigns` | CRM campaigns (segment, inactive_days, message, promo, recipients) |
| `admins` | Supabase users allowed into `/admin` |
| `settings` | key/value store for future settings |
| view `customer_stats` | orders count, total spent, AOV, first/last order, avg days between orders |
| fn `place_order(payload)` | validates and stores an order with server-side pricing (callable by the public) |
| fn `check_promo(code, subtotal)` | validates promo codes without exposing the promo table |

## 5. Setup
```bash
npm install
cp .env.example .env.local     # fill in values (see below)
npm run dev                    # http://localhost:3000
```

### Supabase (needed for the order database and admin)
1. Create a project at supabase.com.
2. SQL Editor → paste and run **`supabase/schema.sql`**.
3. Authentication → Users → **Add user** (the owner's e-mail and password).
4. SQL Editor:
   ```sql
   insert into public.admins (user_id, email)
   select id, email from auth.users where email = 'owner@example.com';
   ```
5. Put the project URL and anon key in `.env.local`, restart, open **/admin**, log in, then go to **Məlumat importu → Yalnız yeniləri yüklə**.
6. Confirm the real prices, ingredients, branch addresses and hours in the admin, and clear the “Qiymət təsdiqlənməyib” flag.

## 6. Environment variables
| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | for backend/admin | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | for backend/admin | Supabase anon (public) key. Security comes from RLS. |
| `NEXT_PUBLIC_SITE_URL` | recommended | e.g. `https://banitosushi.az` (SEO, sitemap, OG) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | optional | default `994519759038` |
| `NEXT_PUBLIC_SHOW_PLACEHOLDER_BADGES` | optional | `false` hides the “nümunə” price badges |

Never put the Supabase **service_role** key in this app.

## 7. Deployment
**Vercel (recommended)**
1. Push the project to GitHub, then go to vercel.com → New Project → import it.
2. Add the environment variables above → Deploy.
3. Add the domain (e.g. banitosushi.az) under Project → Domains and update `NEXT_PUBLIC_SITE_URL`.
4. In Supabase → Authentication → URL Configuration, set the Site URL to your domain.

**Any static host (Netlify, Cloudflare Pages, cPanel)**
`STATIC_EXPORT=1 npm run build` produces a fully static site in `out/`. The admin and Supabase still work because they run in the browser.

## 8. Editing content without the admin
- Products: `src/data/products.ts`
- Categories: `src/data/categories.ts`
- Zones, branches, promo codes: `src/data/delivery.ts`
- Promotions and phone number: `src/data/site.ts`
- Texts: `src/i18n/az.ts`

## 9. Adding Russian / English
Copy `src/i18n/az.ts` to `ru.ts` / `en.ts` (same keys), register it in `src/i18n/index.ts`, and pick the locale from a cookie or route segment.

## Docs

- [docs/customer-accounts.md](docs/customer-accounts.md) — guest checkout, on-device history, future account design
- [docs/device-testing.md](docs/device-testing.md) — manual iPhone / Android / desktop checklist
