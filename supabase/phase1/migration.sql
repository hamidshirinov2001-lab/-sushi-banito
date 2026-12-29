-- BANITO SUSHI — Phase 1 (bugs 2, 5, 6). Applied to production on 2026-12-29 with the owner's approval (migration phase1_bugs_2_5_6).
-- Additive only: 3 new columns, 2 helper functions, 3 replaced functions. No rows are deleted, no column is dropped.
-- Apply BEFORE the matching website code goes live. Undo with rollback.sql.
begin;

-- Stop if production changed since this file was written (the old bodies are the ones rollback.sql restores).
do $guard$
declare bad text;
begin
  select string_agg(p.proname, ', ') into bad from pg_proc p
   join (values ('place_order','385eaee9bdfaffb2d2d466ebd2b6a6f4'), ('check_promo','b3d48bf9ca920afba8613e17b375b623'),
                ('ops_sync_products','2a59419cc28952349a27a6e05fcc9244')) e(n, h) on e.n = p.proname
   where p.pronamespace = 'public'::regnamespace and md5(p.prosrc) <> e.h;
  if bad is not null then raise exception 'phase1: unexpected version of %', bad; end if;
end $guard$;

-- ---------- BUG 6: opening hours ----------
-- Both empty = hours not confirmed by the owner: the branch behaves exactly as today.
alter table public.branches add column if not exists open_time time, add column if not exists close_time time;
alter table public.branches add constraint branches_hours_both check ((open_time is null) = (close_time is null));

-- Opening minute counts as open, closing minute as closed. close < open = works past midnight. Equal = 24 hours.
create or replace function public.branch_is_open(p_open time, p_close time, p_at timestamptz)
returns boolean language sql immutable set search_path to 'public' as $function$
  select case
    when p_open is null or p_close is null or p_open = p_close then true
    when p_open < p_close then t >= p_open and t < p_close
    else t >= p_open or t < p_close end
  from (select (p_at at time zone 'Asia/Baku')::time as t) x
$function$;

-- ---------- BUG 5: first-order promo ----------
alter table public.promo_codes add column if not exists first_order_only boolean not null default false;
-- The site advertises BANITO10 as "İlk sifarişə 10% endirim". This is the only existing row that changes.
update public.promo_codes set first_order_only = true where code = 'BANITO10';

-- A previous order = any order of this phone number that was not cancelled. Internal: anon must not be able to
-- ask whether a phone number has ordered before, so nobody outside place_order may call it.
create or replace function public.has_previous_order(p_phone9 text, p_except uuid)
returns boolean language sql stable set search_path to 'public' as $function$
  select exists (select 1 from orders o
    where right(regexp_replace(o.phone, '[^0-9]', '', 'g'), 9) = p_phone9
      and o.status <> 'cancelled' and o.id is distinct from p_except)
$function$;
revoke all on function public.has_previous_order(text, uuid) from public, anon, authenticated;
revoke all on function public.branch_is_open(time, time, timestamptz) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_promo(p_code text, p_subtotal numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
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
  return jsonb_build_object('valid', true, 'type', v.type, 'value', v.value, 'min_order', v.min_order,
    'first_order_only', v.first_order_only);
end $function$;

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
  v_zone record; v_branch record; v_promo record; v_phone9 text; v_item jsonb; v_prod record;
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

  -- one order at a time per phone number: simultaneous requests queue here, so the checks below always see the
  -- order that was committed just before (first-order promo) and a repeated request returns the same order
  v_phone9 := right(regexp_replace(v_phone, '[^0-9]', '', 'g'), 9);
  perform pg_advisory_xact_lock(hashtextextended('banito-order-phone:' || v_phone9, 0));
  if v_ref is not null then
    select id, order_number, track_token, subtotal, discount, delivery_fee, total, pieces into v_existing from orders where client_ref = v_ref;
    if found then
      return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'track_token', v_existing.track_token,
        'subtotal', v_existing.subtotal, 'discount', v_existing.discount, 'delivery_fee', v_existing.delivery_fee,
        'total', v_existing.total, 'pieces', v_existing.pieces, 'duplicate', true);
    end if;
  end if;

  select * into v_zone from delivery_zones where id = payload->>'zone_id' and active;
  if not found then raise exception 'invalid_zone'; end if;
  select * into v_branch from branches where id = payload->>'branch_id' and available;
  if not found then raise exception 'invalid_branch'; end if;
  -- opening hours (Asia/Baku). Not confirmed yet (empty) = no time limit, as before
  if not branch_is_open(v_branch.open_time, v_branch.close_time, now()) then raise exception 'branch_closed'; end if;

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
    if found and v_promo.first_order_only and has_previous_order(v_phone9, v_order) then
      raise exception 'promo_not_eligible';
    end if;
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
end $function$;

-- ---------- BUG 2: product sync ----------
-- Owned by the management program (always overwritten, an empty/zero value included):
--   name, category, pieces, price, active, sort, in_builder
-- Shared: description — a non-empty text from the program wins; an empty one keeps the website text.
-- Owned by the website (never touched on update): image_url, image_meta, ingredients, badges, is_bestseller, promo_price, visual
CREATE OR REPLACE FUNCTION public.ops_sync_products(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ins int; off int;
begin
  insert into products (id, name, category, pieces, price, description, ingredients, visual, badges, is_bestseller, active, in_builder, sort, is_placeholder, source)
  select x->>'id', x->>'name', x->>'category', coalesce((x->>'pieces')::int, 0), (x->>'price')::numeric, coalesce(x->>'description',''), '{}',
         coalesce(x->>'visual','set'), '{}', false, coalesce((x->>'active')::boolean, true), coalesce((x->>'in_builder')::boolean, false),
         coalesce((x->>'sort')::int, 0), false, 'ops'
  from jsonb_array_elements(p) x
  on conflict (id) do update set name = excluded.name, category = excluded.category, pieces = excluded.pieces, price = excluded.price,
    description = case when nullif(btrim(excluded.description), '') is null then products.description else excluded.description end,
    active = excluded.active, sort = excluded.sort, is_placeholder = false, source = 'ops',
    in_builder = excluded.in_builder,
    visual = case when products.source = 'ops' then products.visual else excluded.visual end;
  get diagnostics ins = row_count;
  update products set active = false
   where active and (source = 'site' or (source = 'ops' and id not in (select x->>'id' from jsonb_array_elements(p) x)));
  get diagnostics off = row_count;
  return jsonb_build_object('upserted', ins, 'deactivated', off);
end $function$;

commit;
