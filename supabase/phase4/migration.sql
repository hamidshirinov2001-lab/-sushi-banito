-- Phase 4: sushi cake builder. ADDITIVE: one new table, one new row in "settings", three new functions and a new version of
-- place_order() that behaves exactly as before for orders without a cake. No existing table, column or row is changed.
-- The feature is created switched OFF; the owner reviews the settings in the admin panel (Sushi tortları) and switches it on.
-- Undo: rollback.sql
begin;

create table if not exists public.cake_orders (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade, -- unique: one cake, so one fee, per order
  config_ref uuid not null unique,                                              -- unique: one design is ordered once
  design jsonb not null,
  items jsonb not null,
  decorations jsonb not null default '[]',
  occasion text not null,
  event_date date not null,
  event_time time,
  inscription text,
  notes text,
  pieces int not null check (pieces > 0),
  product_total numeric not null check (product_total >= 0),
  service_fee numeric not null check (service_fee = 20),
  decoration_total numeric not null default 0 check (decoration_total >= 0),
  total numeric not null,
  needs_change boolean not null default false,
  staff_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total = product_total + service_fee + decoration_total)
);
create index if not exists cake_orders_event_date on public.cake_orders (event_date);
drop trigger if exists cake_orders_touch on public.cake_orders;
create trigger cake_orders_touch before update on public.cake_orders for each row execute function public.touch_updated_at();
alter table public.cake_orders enable row level security;
revoke all on public.cake_orders from public, anon, authenticated;
-- staff read the request and write only their own two fields; what the customer ordered stays as it was ordered
grant select, update (needs_change, staff_note) on public.cake_orders to authenticated;
grant all on public.cake_orders to service_role;
drop policy if exists "admin read cakes" on public.cake_orders;
create policy "admin read cakes" on public.cake_orders for select to authenticated using (public.is_admin());
drop policy if exists "admin review cakes" on public.cake_orders;
create policy "admin review cakes" on public.cake_orders for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- the fixed preparation fee, in one place
create or replace function public.cake_fee() returns numeric language sql immutable set search_path = public as $$ select 20::numeric $$;

insert into public.settings (key, value) values ('sushi_cake', $cfg${
  "enabled": false,
  "min_rolls": 7,
  "min_set_pieces": 60,
  "lead_days": 2,
  "max_days": 90,
  "products": [],
  "types": [
    {"id": "classic", "on": true, "min": 56, "max": 74},
    {"id": "large", "on": true, "min": 69, "max": 124},
    {"id": "tiers", "on": true, "min": 56, "max": 110},
    {"id": "custom", "on": true, "min": 56, "max": 80}
  ],
  "plates": [{"id": "slate", "on": true}, {"id": "ceramic", "on": true}, {"id": "wood", "on": true}],
  "bases": [{"id": "burgundy", "on": true}, {"id": "ivory", "on": true}, {"id": "gold", "on": true}, {"id": "green", "on": true}],
  "decorations": [
    {"id": "topper", "name": "Ad günü topperi", "price": 0, "on": false},
    {"id": "candles", "name": "Şamlar", "price": 0, "on": false},
    {"id": "lettering", "name": "Yazı lövhəsi", "price": 0, "on": false},
    {"id": "ornaments", "name": "Bayram bəzəkləri", "price": 0, "on": false}
  ],
  "inscription": {"on": false, "max": 30}
}$cfg$::jsonb) on conflict (key) do nothing;

-- what the website may know: the settings above (no customer data, no secrets)
create or replace function public.cake_config() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from settings where key = 'sushi_cake'), '{"enabled": false}'::jsonb) || jsonb_build_object('fee', cake_fee());
$$;

-- Checks one cake design and prices it from the product table. Raises cake_* when something is not allowed.
create or replace function public.cake_quote(p jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := cake_config();
  v_type jsonb; v_item record; v_prod record; v_dec jsonb; v_id text;
  v_items jsonb := '[]'; v_decs jsonb := '[]';
  v_rolls int := 0; v_bigset boolean := false; v_pieces int := 0; v_total numeric := 0; v_dectotal numeric := 0; v_unit numeric;
  v_date date; v_time time; v_today date := (now() at time zone 'Asia/Baku')::date;
  v_text text; v_note text; v_occ text; v_shape text; v_names text;
begin
  if not coalesce((c->>'enabled')::boolean, false) then raise exception 'cake_disabled'; end if;
  select t into v_type from jsonb_array_elements(c->'types') t where t->>'id' = p->>'type' and (t->>'on')::boolean;
  if v_type is null then raise exception 'cake_type'; end if;
  v_shape := case when p->>'type' = 'custom' then coalesce(p->>'shape', '') else 'round' end;
  if v_shape not in ('round', 'heart', 'square') or (p->>'type' = 'custom' and v_shape = 'round') then raise exception 'cake_type'; end if;
  if coalesce(p->>'pattern', '') not in ('rings', 'slices', 'mix', 'spiral')
     or coalesce(p->>'theme', '') not in ('birthday', 'minimal', 'romantic', 'celebration')
     or not exists (select 1 from jsonb_array_elements(c->'plates') x where x->>'id' = p->>'plate' and (x->>'on')::boolean)
     or not exists (select 1 from jsonb_array_elements(c->'bases') x where x->>'id' = p->>'base' and (x->>'on')::boolean)
  then raise exception 'cake_design'; end if;
  v_occ := coalesce(p->>'occasion', '');
  if v_occ not in ('birthday', 'anniversary', 'romantic', 'celebration', 'corporate', 'other') then raise exception 'cake_occasion'; end if;

  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 30 then raise exception 'cake_minimum'; end if;
  begin
    -- the same product listed twice counts once, with the summed quantity
    for v_item in select x->>'product_id' id, sum((x->>'qty')::int)::int qty, min((x->>'qty')::int) least_qty
                    from jsonb_array_elements(p->'items') x group by 1 order by 1 loop
      if v_item.least_qty is null or v_item.least_qty < 1 or v_item.qty > 30 then raise exception 'cake_quantity'; end if;
      select * into v_prod from products where id = v_item.id and active;
      -- only products the owner approved for cakes, with a known piece count
      if not found or not coalesce((c->'products') ? v_item.id, false) or v_prod.category not in ('rolls', 'sets') or v_prod.pieces < 2
         or (v_prod.category = 'sets' and v_prod.pieces < (c->>'min_set_pieces')::int) then
        raise exception 'cake_product:%', left(coalesce(v_item.id, ''), 40);
      end if;
      v_unit := coalesce(nullif(v_prod.promo_price, 0), v_prod.price);
      if v_prod.category = 'sets' then v_bigset := true; else v_rolls := v_rolls + v_item.qty; end if;
      v_pieces := v_pieces + v_prod.pieces * v_item.qty;
      v_total := v_total + v_unit * v_item.qty;
      v_items := v_items || jsonb_build_object('product_id', v_prod.id, 'name', v_prod.name, 'category', v_prod.category, 'visual', v_prod.visual,
        'qty', v_item.qty, 'unit_price', v_unit, 'pieces', v_prod.pieces * v_item.qty, 'line_total', v_unit * v_item.qty);
      v_names := concat_ws(', ', v_names, v_prod.name || ' ×' || v_item.qty);
    end loop;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'cake_quantity';
  end;
  if v_rolls < (c->>'min_rolls')::int and not v_bigset then raise exception 'cake_minimum'; end if;
  if v_pieces < (v_type->>'min')::int or v_pieces > (v_type->>'max')::int then raise exception 'cake_capacity'; end if;

  if jsonb_typeof(p->'decorations') = 'array' then
    for v_id in select distinct x from jsonb_array_elements_text(p->'decorations') x order by 1 loop
      v_dec := null;
      select d into v_dec from jsonb_array_elements(c->'decorations') d where d->>'id' = v_id and (d->>'on')::boolean;
      if v_dec is null then raise exception 'cake_decoration'; end if;
      v_dectotal := v_dectotal + (v_dec->>'price')::numeric;
      v_decs := v_decs || jsonb_build_object('id', v_id, 'name', v_dec->>'name', 'price', (v_dec->>'price')::numeric);
    end loop;
  end if;

  v_text := left(regexp_replace(trim(coalesce(p->>'inscription', '')), '\s+', ' ', 'g'), 200);
  if v_text <> '' and (not coalesce((c->'inscription'->>'on')::boolean, false) or length(v_text) > (c->'inscription'->>'max')::int) then
    raise exception 'cake_inscription';
  end if;
  v_note := left(trim(coalesce(p->>'notes', '')), 500);
  begin
    v_date := (p->>'date')::date;
    v_time := nullif(p->>'time', '')::time;
  exception when others then
    raise exception 'cake_date';
  end;
  if v_date is null or v_date < v_today + (c->>'lead_days')::int or v_date > v_today + (c->>'max_days')::int then raise exception 'cake_date'; end if;

  return jsonb_build_object(
    'design', jsonb_build_object('type', p->>'type', 'shape', v_shape, 'pattern', p->>'pattern', 'plate', p->>'plate', 'base', p->>'base', 'theme', p->>'theme'),
    'items', v_items, 'decorations', v_decs, 'occasion', v_occ, 'event_date', v_date, 'event_time', coalesce(to_char(v_time, 'HH24:MI'), ''),
    'inscription', v_text, 'notes', v_note, 'rolls', v_rolls, 'pieces', v_pieces,
    'product_total', v_total, 'service_fee', cake_fee(), 'decoration_total', v_dectotal, 'total', v_total + cake_fee() + v_dectotal,
    'summary', concat_ws(' · ',
      '🎂 SUSHİ TORTU: ' || to_char(v_date, 'DD.MM.YYYY') || coalesce(', saat ' || to_char(v_time, 'HH24:MI'), '') || ' (tarix təsdiqlənməlidir)',
      case p->>'type' when 'classic' then 'klassik dairəvi' when 'large' then 'böyük dairəvi' when 'tiers' then 'iki mərtəbəli'
        else case v_shape when 'heart' then 'ürək formalı' else 'kvadrat' end end,
      v_pieces || ' ədəd', v_names, 'yazı: "' || nullif(v_text, '') || '"', 'tort qeydi: ' || nullif(v_note, '')));
end $$;

revoke all on function public.cake_fee(), public.cake_config(), public.cake_quote(jsonb) from public, anon, authenticated;
grant execute on function public.cake_config(), public.cake_quote(jsonb) to anon, authenticated, service_role;
grant execute on function public.cake_fee() to service_role;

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
  -- sushi cake (optional): checked and priced by cake_quote(); no price is taken from the browser
  v_cake jsonb := case when jsonb_typeof(payload->'cake') = 'object' then payload->'cake' end;
  v_q jsonb; v_cref uuid; v_items jsonb; v_promo_base numeric;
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
  v_items := case when jsonb_typeof(payload->'items') = 'array' then payload->'items' else '[]'::jsonb end;
  if jsonb_array_length(v_items) = 0 and v_cake is null then raise exception 'empty_order'; end if;
  if jsonb_array_length(v_items) > 100 then raise exception 'too_many_items'; end if;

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

  if v_cake is not null then
    begin
      v_cref := (v_cake->>'ref')::uuid;
    exception when others then
      v_cref := null;
    end;
    if v_cref is null then raise exception 'cake_ref'; end if;
    -- the same cake design is never ordered twice, not even from another tab with another client_ref
    if exists (select 1 from cake_orders where config_ref = v_cref) then raise exception 'cake_duplicate'; end if;
    v_q := cake_quote(v_cake);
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

  for v_item in select * from jsonb_array_elements(v_items) loop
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

  if v_q is not null then
    insert into order_items (order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label)
    select v_order, x->>'product_id', x->>'name', (x->>'qty')::int, (x->>'unit_price')::numeric, (x->>'pieces')::int, (x->>'line_total')::numeric, 'Sushi tortu'
      from jsonb_array_elements(v_q->'items') x;
    v_subtotal := v_subtotal + (v_q->>'product_total')::numeric;
    v_pieces := v_pieces + (v_q->>'pieces')::int;
  end if;
  -- a promo code lowers product prices only, never the cake preparation fee or decorations
  v_promo_base := v_subtotal;
  if v_q is not null then
    insert into order_items (order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label)
    values (v_order, null, 'Sushi tortunun hazırlanması', 1, cake_fee(), 0, cake_fee(), 'Sushi tortu');
    insert into order_items (order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label)
    select v_order, null, 'Bəzək: ' || (d->>'name'), 1, (d->>'price')::numeric, 0, (d->>'price')::numeric, 'Sushi tortu'
      from jsonb_array_elements(v_q->'decorations') d;
    v_subtotal := v_subtotal + cake_fee() + (v_q->>'decoration_total')::numeric;
    insert into cake_orders (order_id, config_ref, design, items, decorations, occasion, event_date, event_time, inscription, notes,
                             pieces, product_total, service_fee, decoration_total, total)
    values (v_order, v_cref, v_q->'design', v_q->'items', v_q->'decorations', v_q->>'occasion', (v_q->>'event_date')::date,
            nullif(v_q->>'event_time', '')::time, nullif(v_q->>'inscription', ''), nullif(v_q->>'notes', ''),
            (v_q->>'pieces')::int, (v_q->>'product_total')::numeric, cake_fee(), (v_q->>'decoration_total')::numeric, (v_q->>'total')::numeric);
    -- the operator's program shows the order note, so the cake is described there too
    update orders set notes = concat_ws(E'\n', v_q->>'summary', nullif(notes, '')) where id = v_order;
  end if;

  if coalesce(payload->>'promo_code', '') <> '' then
    select * into v_promo from promo_codes
     where upper(code) = upper(left(payload->>'promo_code', 40)) and active and (expires_at is null or expires_at > now());
    if found and v_promo.first_order_only and has_previous_order(v_phone9, v_order) then
      raise exception 'promo_not_eligible';
    end if;
    if found and v_promo_base >= v_promo.min_order then
      v_discount := case when v_promo.type = 'percent' then round(v_promo_base * v_promo.value / 100, 2) else least(v_promo.value, v_promo_base) end;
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

commit;
