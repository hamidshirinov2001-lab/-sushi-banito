-- =====================================================================
-- SUSHİ BANİTO — Supabase / PostgreSQL schema
-- Run in Supabase → SQL Editor (whole file). Safe to re-run.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- admins
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- catalogue
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  pieces int not null default 1 check (pieces > 0),
  price numeric(10,2) not null check (price >= 0),
  promo_price numeric(10,2) check (promo_price is null or promo_price >= 0),
  description text default '',
  ingredients text[] not null default '{}',
  image_url text,
  visual text not null default 'philadelphia',
  badges text[] not null default '{}',
  is_bestseller boolean not null default false,
  active boolean not null default true,
  in_builder boolean not null default false,
  sort int not null default 0,
  is_placeholder boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_zones (
  id text primary key,
  name text not null,
  fee numeric(10,2) not null default 0 check (fee >= 0),
  active boolean not null default true,
  sort int not null default 0
);

create table if not exists public.branches (
  id text primary key,
  name text not null,
  address text default '',
  phone text default '',
  whatsapp text default '',
  hours text default '',
  coverage text default '',
  zone_ids text[] not null default '{}',   -- empty = all zones
  available boolean not null default true,
  is_placeholder boolean not null default true
);

create table if not exists public.promo_codes (
  code text primary key,
  type text not null check (type in ('percent','fixed')),
  value numeric(10,2) not null check (value > 0),
  min_order numeric(10,2) not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- customers & orders
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null,
  last_address text,
  notes text,
  created_at timestamptz not null default now()
);

create sequence if not exists public.order_number_seq start 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint not null unique default nextval('public.order_number_seq'),
  customer_id uuid not null references public.customers(id) on delete restrict,
  customer_name text not null,
  phone text not null,
  address text not null,
  apartment text,
  zone_id text references public.delivery_zones(id),
  zone_name text,
  branch_id text references public.branches(id),
  notes text,
  promo_code text,
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  pieces int not null default 0,
  status text not null default 'new' check (status in ('new','confirmed','preparing','on_the_way','completed','cancelled')),
  channel text not null default 'whatsapp',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  product_name text not null,
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null,
  pieces int not null default 0,
  line_total numeric(10,2) not null,
  group_label text
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------- CRM campaigns
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  segment text not null,
  inactive_days int,
  message text not null,
  promo_code text,
  recipients int not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

-- ---------------------------------------------------------------- updated_at trigger
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- customer statistics view (CRM)
create or replace view public.customer_stats
with (security_invoker = true) as
select
  c.id, c.name, c.phone, c.last_address, c.created_at,
  count(o.id) filter (where o.status <> 'cancelled')                         as orders_count,
  coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0)           as total_spent,
  coalesce(avg(o.total) filter (where o.status <> 'cancelled'), 0)           as avg_order_value,
  min(o.created_at) filter (where o.status <> 'cancelled')                   as first_order_at,
  max(o.created_at) filter (where o.status <> 'cancelled')                   as last_order_at,
  case when count(o.id) filter (where o.status <> 'cancelled') > 1 then
    extract(epoch from (max(o.created_at) filter (where o.status <> 'cancelled') - min(o.created_at) filter (where o.status <> 'cancelled')))
      / 86400.0 / (count(o.id) filter (where o.status <> 'cancelled') - 1)
  end                                                                        as avg_days_between_orders
from public.customers c
left join public.orders o on o.customer_id = c.id
group by c.id;

-- ---------------------------------------------------------------- RPC: validate promo (public)
create or replace function public.check_promo(p_code text, p_subtotal numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v record;
begin
  select * into v from promo_codes
   where upper(code) = upper(trim(p_code)) and active and (expires_at is null or expires_at > now());
  if not found or p_subtotal < v.min_order then
    return jsonb_build_object('valid', false);
  end if;
  return jsonb_build_object('valid', true, 'type', v.type, 'value', v.value, 'min_order', v.min_order);
end $$;

-- ---------------------------------------------------------------- RPC: place order (public)
-- Prices, delivery fee and discount are recalculated on the server from the database,
-- so a customer cannot change the price in the browser.
create or replace function public.place_order(payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_phone text := regexp_replace(coalesce(payload->>'phone', ''), '[^0-9+]', '', 'g');
  v_name text := left(trim(coalesce(payload->>'name', '')), 120);
  v_customer uuid;
  v_order uuid;
  v_number bigint;
  v_zone record;
  v_promo record;
  v_item jsonb;
  v_prod record;
  v_qty int;
  v_unit numeric;
  v_subtotal numeric := 0;
  v_pieces int := 0;
  v_discount numeric := 0;
  v_count int := 0;
begin
  if length(v_phone) < 9 then raise exception 'invalid_phone'; end if;
  if length(v_name) < 2 then raise exception 'invalid_name'; end if;
  if coalesce(trim(payload->>'address'), '') = '' then raise exception 'invalid_address'; end if;
  if jsonb_typeof(payload->'items') <> 'array' or jsonb_array_length(payload->'items') = 0 then raise exception 'empty_order'; end if;
  if jsonb_array_length(payload->'items') > 100 then raise exception 'too_many_items'; end if;

  select * into v_zone from delivery_zones where id = payload->>'zone_id' and active;
  if not found then raise exception 'invalid_zone'; end if;

  if not exists (select 1 from branches where id = payload->>'branch_id' and available) then
    raise exception 'invalid_branch';
  end if;

  insert into customers (phone, name, last_address)
  values (v_phone, v_name, payload->>'address')
  on conflict (phone) do update set name = excluded.name, last_address = excluded.last_address
  returning id into v_customer;

  insert into orders (customer_id, customer_name, phone, address, apartment, zone_id, zone_name, branch_id, notes, channel)
  values (v_customer, v_name, v_phone, left(payload->>'address', 300), left(payload->>'apartment', 120), v_zone.id, v_zone.name,
          payload->>'branch_id', left(payload->>'notes', 600), coalesce(payload->>'channel', 'whatsapp'))
  returning id, order_number into v_order, v_number;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    v_qty := greatest(1, least(50, coalesce((v_item->>'qty')::int, 1)));
    select * into v_prod from products where id = v_item->>'product_id' and active;
    if not found then raise exception 'invalid_product:%', v_item->>'product_id'; end if;
    v_unit := coalesce(nullif(v_prod.promo_price, 0), v_prod.price);
    insert into order_items (order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label)
    values (v_order, v_prod.id, v_prod.name, v_qty, v_unit,
            case when v_prod.category in ('extras','drinks') then 0 else v_prod.pieces * v_qty end,
            v_unit * v_qty, left(v_item->>'group_label', 80));
    v_subtotal := v_subtotal + v_unit * v_qty;
    if v_prod.category not in ('extras','drinks') then v_pieces := v_pieces + v_prod.pieces * v_qty; end if;
    v_count := v_count + 1;
  end loop;

  if coalesce(payload->>'promo_code', '') <> '' then
    select * into v_promo from promo_codes
     where upper(code) = upper(payload->>'promo_code') and active and (expires_at is null or expires_at > now());
    if found and v_subtotal >= v_promo.min_order then
      v_discount := case when v_promo.type = 'percent' then round(v_subtotal * v_promo.value / 100, 2) else least(v_promo.value, v_subtotal) end;
    end if;
  end if;

  update orders set
    subtotal = round(v_subtotal, 2),
    discount = v_discount,
    delivery_fee = v_zone.fee,
    total = round(v_subtotal - v_discount + v_zone.fee, 2),
    pieces = v_pieces,
    promo_code = case when v_discount > 0 then upper(payload->>'promo_code') end
  where id = v_order;

  return jsonb_build_object(
    'order_id', v_order, 'order_number', v_number, 'subtotal', round(v_subtotal, 2), 'discount', v_discount,
    'delivery_fee', v_zone.fee, 'total', round(v_subtotal - v_discount + v_zone.fee, 2), 'pieces', v_pieces
  );
end $$;

grant execute on function public.place_order(jsonb) to anon, authenticated;
grant execute on function public.check_promo(text, numeric) to anon, authenticated;

-- ---------------------------------------------------------------- Row Level Security
alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.branches enable row level security;
alter table public.promo_codes enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.campaigns enable row level security;
alter table public.settings enable row level security;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select using (user_id = auth.uid());

drop policy if exists "public read products" on public.products;
create policy "public read products" on public.products for select using (active or public.is_admin());
drop policy if exists "admin write products" on public.products;
create policy "admin write products" on public.products for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read zones" on public.delivery_zones;
create policy "public read zones" on public.delivery_zones for select using (active or public.is_admin());
drop policy if exists "admin write zones" on public.delivery_zones;
create policy "admin write zones" on public.delivery_zones for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read branches" on public.branches;
create policy "public read branches" on public.branches for select using (true);
drop policy if exists "admin write branches" on public.branches;
create policy "admin write branches" on public.branches for all using (public.is_admin()) with check (public.is_admin());

-- admin-only tables
do $$
declare t text;
begin
  foreach t in array array['promo_codes','customers','orders','order_items','campaigns','settings'] loop
    execute format('drop policy if exists "admin all %1$s" on public.%1$I', t);
    execute format('create policy "admin all %1$s" on public.%1$I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Storage bucket for product photos
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "public read product images" on storage.objects;
create policy "public read product images" on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "admin upload product images" on storage.objects;
create policy "admin upload product images" on storage.objects for insert with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "admin update product images" on storage.objects;
create policy "admin update product images" on storage.objects for update using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "admin delete product images" on storage.objects;
create policy "admin delete product images" on storage.objects for delete using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "admin read product images" on storage.objects;
create policy "admin read product images" on storage.objects for select to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- ---------------------------------------------------------------- Realtime (live new-order alerts in admin)
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when others then null; end $$;

-- =====================================================================
-- AFTER RUNNING: create the owner account in Authentication → Users,
-- then make it an admin (replace the e-mail):
--   insert into public.admins (user_id, email)
--   select id, email from auth.users where email = 'owner@banitosushi.az';
-- Then log in at /admin and press "Standart məlumatları yüklə".
-- =====================================================================
