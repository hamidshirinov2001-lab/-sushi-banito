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


-- =====================================================================
-- v4 — security hardening, idempotent orders, rate limits, anonymous analytics
-- (applied to the live project as migrations security_hardening_v4, place_order_v4,
--  privacy_analytics_v1; reproduced here so a fresh project matches production)
-- =====================================================================
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke select on public.orders, public.order_items, public.customers, public.settings, public.admins, public.campaigns, public.promo_codes from anon;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon;

create table if not exists public.rate_limits (key text primary key, hits int not null default 0, window_start timestamptz not null default now());
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

alter table public.orders add column if not exists client_ref uuid;
create unique index if not exists orders_client_ref_key on public.orders (client_ref) where client_ref is not null;

update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif'] where id = 'product-images';

create table if not exists public.site_events (
  id bigserial primary key, created_at timestamptz not null default now(),
  vid text not null, sid text not null,
  evt text not null check (evt in ('page_view','product_view','add_to_cart','checkout_start','order_placed','heartbeat')),
  product_id text, path text);
create index if not exists site_events_created_idx on public.site_events (created_at);
create index if not exists site_events_vid_idx on public.site_events (vid, created_at);
alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;
create policy "admin read events" on public.site_events for select to authenticated using (is_admin());
grant select on public.site_events to authenticated;

CREATE OR REPLACE FUNCTION public.check_promo(p_code text, p_subtotal numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v record;
begin
  if not rl_hit('promo:ip:' || rl_client_ip(), 30, 600) then raise exception 'rate_limited'; end if;
  select * into v from promo_codes
   where upper(code) = upper(trim(p_code)) and active and (expires_at is null or expires_at > now());
  if not found or p_subtotal < v.min_order then
    return jsonb_build_object('valid', false);
  end if;
  return jsonb_build_object('valid', true, 'type', v.type, 'value', v.value, 'min_order', v.min_order);
end $function$
;

CREATE OR REPLACE FUNCTION public.log_events(p jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x jsonb; n int := 0;
begin
  if jsonb_typeof(p) is distinct from 'array' then return 0; end if;
  if jsonb_array_length(p) > 30 then return 0; end if;
  if not rl_hit('ev:' || rl_client_ip(), 240, 600) then return 0; end if;
  for x in select * from jsonb_array_elements(p) loop
    if (x->>'vid') ~ '^[A-Za-z0-9-]{8,40}$' and (x->>'sid') ~ '^[A-Za-z0-9-]{8,40}$'
       and x->>'evt' in ('page_view','product_view','add_to_cart','checkout_start','order_placed','heartbeat') then
      insert into site_events (vid, sid, evt, product_id, path)
      values (x->>'vid', x->>'sid', x->>'evt', left(nullif(x->>'pid',''), 40), left(nullif(x->>'path',''), 80));
      n := n + 1;
    end if;
  end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.place_order(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_phone text := regexp_replace(coalesce(payload->>'phone', ''), '[^0-9+]', '', 'g');
  v_name text := left(regexp_replace(trim(coalesce(payload->>'name', '')), '\s+', ' ', 'g'), 120);
  v_addr text := left(trim(coalesce(payload->>'address', '')), 300);
  v_pay text := coalesce(nullif(payload->>'payment',''), 'cash');
  v_ref uuid;
  v_existing record;
  v_ip text := rl_client_ip();
  v_customer uuid; v_order uuid; v_number bigint; v_token uuid;
  v_zone record; v_promo record; v_item jsonb; v_prod record;
  v_qty int; v_unit numeric; v_subtotal numeric := 0; v_pieces int := 0; v_discount numeric := 0;
begin
  -- idempotency: the same checkout attempt returns the order it already created
  begin
    v_ref := nullif(payload->>'client_ref', '')::uuid;
  exception when others then
    v_ref := null;
  end;
  if v_ref is not null then
    select id, order_number, track_token, subtotal, discount, delivery_fee, total, pieces into v_existing from orders where client_ref = v_ref;
    if found then
      return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'track_token', v_existing.track_token,
        'subtotal', v_existing.subtotal, 'discount', v_existing.discount, 'delivery_fee', v_existing.delivery_fee,
        'total', v_existing.total, 'pieces', v_existing.pieces, 'duplicate', true);
    end if;
  end if;

  -- validation (prices and fees are never taken from the browser)
  if v_phone !~ '^\+?[0-9]{9,15}$' then raise exception 'invalid_phone'; end if;
  if length(v_name) < 2 then raise exception 'invalid_name'; end if;
  if v_pay not in ('cash','card','online') then raise exception 'invalid_payment'; end if;
  if length(v_addr) < 4 then raise exception 'invalid_address'; end if;
  if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') = 0 then raise exception 'empty_order'; end if;
  if jsonb_array_length(payload->'items') > 100 then raise exception 'too_many_items'; end if;

  -- abuse protection: per network address and per phone number
  if not rl_hit('order:ip:' || v_ip, 8, 600) then raise exception 'rate_limited'; end if;
  if not rl_hit('order:phone:' || right(v_phone, 9), 4, 600) then raise exception 'rate_limited'; end if;

  select * into v_zone from delivery_zones where id = payload->>'zone_id' and active;
  if not found then raise exception 'invalid_zone'; end if;
  if not exists (select 1 from branches where id = payload->>'branch_id' and available) then raise exception 'invalid_branch'; end if;

  insert into customers (phone, name, last_address) values (v_phone, v_name, v_addr)
  on conflict (phone) do update set name = excluded.name, last_address = excluded.last_address
  returning id into v_customer;

  insert into orders (customer_id, customer_name, phone, address, apartment, zone_id, zone_name, branch_id, notes, channel, payment, client_ref)
  values (v_customer, v_name, v_phone, v_addr, left(payload->>'apartment', 120), v_zone.id, v_zone.name,
          payload->>'branch_id', left(payload->>'notes', 600), case when payload->>'channel' in ('site','whatsapp','phone','admin') then payload->>'channel' else 'site' end, v_pay, v_ref)
  returning id, order_number, track_token into v_order, v_number, v_token;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    begin
      v_qty := greatest(1, least(50, coalesce((v_item->>'qty')::int, 1)));
    exception when others then
      raise exception 'invalid_quantity';
    end;
    select * into v_prod from products where id = v_item->>'product_id' and active;
    if not found then raise exception 'invalid_product:%', left(v_item->>'product_id', 40); end if;
    v_unit := coalesce(nullif(v_prod.promo_price, 0), v_prod.price);
    insert into order_items (order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label)
    values (v_order, v_prod.id, v_prod.name, v_qty, v_unit,
            case when v_prod.category in ('extras','drinks') then 0 else v_prod.pieces * v_qty end,
            v_unit * v_qty, left(v_item->>'group_label', 80));
    v_subtotal := v_subtotal + v_unit * v_qty;
    if v_prod.category not in ('extras','drinks') then v_pieces := v_pieces + v_prod.pieces * v_qty; end if;
  end loop;

  if coalesce(payload->>'promo_code', '') <> '' then
    select * into v_promo from promo_codes
     where upper(code) = upper(left(payload->>'promo_code', 40)) and active and (expires_at is null or expires_at > now());
    if found and v_subtotal >= v_promo.min_order then
      v_discount := case when v_promo.type = 'percent' then round(v_subtotal * v_promo.value / 100, 2) else least(v_promo.value, v_subtotal) end;
    end if;
  end if;

  update orders set subtotal = round(v_subtotal, 2), discount = v_discount, delivery_fee = v_zone.fee,
    total = round(v_subtotal - v_discount + v_zone.fee, 2), pieces = v_pieces,
    promo_code = case when v_discount > 0 then upper(payload->>'promo_code') end
  where id = v_order;

  return jsonb_build_object('order_id', v_order, 'order_number', v_number, 'track_token', v_token,
    'subtotal', round(v_subtotal, 2), 'discount', v_discount, 'delivery_fee', v_zone.fee,
    'total', round(v_subtotal - v_discount + v_zone.fee, 2), 'pieces', v_pieces);
end $function$
;

CREATE OR REPLACE FUNCTION public.rl_client_ip()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select md5('banito-rl:' || coalesce(
    nullif(current_setting('request.headers', true)::json->>'cf-connecting-ip', ''),
    nullif(current_setting('request.headers', true)::json->>'x-real-ip', ''),
    nullif(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1), ''),
    'unknown'));
$function$
;

CREATE OR REPLACE FUNCTION public.rl_hit(p_key text, p_limit integer, p_seconds integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v int;
begin
  insert into rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into v;
  return v <= p_limit;
end $function$
;

CREATE OR REPLACE FUNCTION public.site_metrics(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365))); r jsonb;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  with ev as (select * from site_events where created_at >= since),
  vis as (select vid from ev group by vid),
  prior as (select distinct e.vid from site_events e join vis v on v.vid = e.vid where e.created_at < since),
  ses as (
    select sid,
      extract(epoch from max(created_at) - min(created_at)) dur,
      count(*) filter (where evt = 'product_view') pv,
      bool_or(evt = 'add_to_cart') added,
      bool_or(evt = 'checkout_start') started,
      bool_or(evt = 'order_placed') placed
    from ev group by sid
  ),
  cust as (select customer_id, count(*) c from orders where created_at >= since and status <> 'cancelled' and customer_id is not null group by customer_id)
  select jsonb_build_object(
    'days', p_days,
    'visitors', (select count(*) from vis),
    'returning_visitors', (select count(*) from prior),
    'new_visitors', (select count(*) from vis) - (select count(*) from prior),
    'sessions', (select count(*) from ses),
    'avg_session_seconds', (select round(coalesce(avg(dur), 0)) from ses),
    'product_views_per_session', (select round(coalesce(avg(pv), 0)::numeric, 2) from ses),
    'add_to_cart_rate', (select round(coalesce(avg(added::int), 0)::numeric * 100, 1) from ses),
    'checkout_starts', (select count(*) from ses where started),
    'checkout_completion_rate', (select case when count(*) filter (where started) = 0 then null else round(100.0 * count(*) filter (where started and placed) / count(*) filter (where started), 1) end from ses),
    'cart_abandonment_rate', (select case when count(*) filter (where added) = 0 then null else round(100.0 * count(*) filter (where added and not placed) / count(*) filter (where added), 1) end from ses),
    'customers_with_orders', (select count(*) from cust),
    'repeat_purchase_rate', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where c > 1) / count(*), 1) end from cust)
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.track_lookup(p_number bigint, p_phone text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v uuid;
begin
  if not rl_hit('lookup:ip:' || rl_client_ip(), 20, 600) then raise exception 'rate_limited'; end if;
  if length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) < 9 then return null; end if;
  select track_token into v from orders
  where order_number = p_number
    and right(regexp_replace(phone, '\D', '', 'g'), 9) = right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 9)
    and created_at > now() - interval '30 days';
  return v;
end $function$
;

revoke all on function public.rl_hit(text,int,int) from public, anon, authenticated;
revoke all on function public.rl_client_ip() from public, anon, authenticated;
grant execute on function public.track_lookup(bigint, text) to anon, authenticated;
revoke all on function public.log_events(jsonb) from public;
grant execute on function public.log_events(jsonb) to anon, authenticated;
revoke all on function public.site_metrics(int) from public, anon;
grant execute on function public.site_metrics(int) to authenticated;

-- =====================================================================
-- 6.1 — real product photos (applied live as migration product_photo_variants)
-- =====================================================================
alter table public.products add column if not exists image_meta jsonb;
comment on column public.products.image_meta is 'Photo variants written by the admin upload (see src/lib/productImages.ts); null = no real photo yet';
update storage.buckets set file_size_limit = 20971520 where id = 'product-images';
-- 6.2: originals move to a private bucket; the public bucket takes only resized WebP/AVIF variants,
-- and the server checks every new file's path, type and size. Existing files and their URLs are unchanged
-- (bucket limits and insert policies apply to new uploads only).

-- 1. private bucket for untouched originals (admin-only; no public URL)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-originals', 'product-originals', false, 20971520, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin read product originals" on storage.objects;
drop policy if exists "admin upload product originals" on storage.objects;
drop policy if exists "admin update product originals" on storage.objects;
drop policy if exists "admin delete product originals" on storage.objects;
create policy "admin read product originals" on storage.objects for select to authenticated
  using (bucket_id = 'product-originals' and public.is_admin());
create policy "admin upload product originals" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-originals' and public.is_admin()
    and name ~ '^products/[a-z0-9_-]{1,80}/[a-z0-9]{4,16}/original\.(jpg|png|webp|avif)$');
create policy "admin update product originals" on storage.objects for update to authenticated
  using (bucket_id = 'product-originals' and public.is_admin())
  with check (bucket_id = 'product-originals' and public.is_admin());
create policy "admin delete product originals" on storage.objects for delete to authenticated
  using (bucket_id = 'product-originals' and public.is_admin());

-- 2. public bucket: only the resized variants (≤ 5 MB, WebP/AVIF, fixed file-name pattern)
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/webp','image/avif']
where id = 'product-images';

drop policy if exists "admin upload product images" on storage.objects;
create policy "admin upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin()
    and name ~ '^products/[a-z0-9_-]{1,80}/[a-z0-9]{4,16}/w[0-9]{1,4}\.(webp|avif)$');

-- 6.3: operator verification flow (applied as migration operator_verification_flow)
--  * ops_ack no longer flips 'new' -> 'confirmed' on import
--  * ops_set_statuses: program 'new' -> site 'new', 'sent' -> 'confirmed'
--  * track_order returns only number/status/time for cancelled orders
