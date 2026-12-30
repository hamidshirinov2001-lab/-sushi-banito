-- Phase 5: sushi cake flow: request -> operator confirms -> payment details -> payment confirmed -> preparation.
-- ADDITIVE: new columns on cake_orders (its fee check becomes "0 or more"), one new row in "settings", two new staff functions, one trigger on orders that acts on
-- cake orders only. Orders without a cake behave exactly as before. The feature stays switched OFF. Undo: rollback.sql
begin;

-- ---------------------------------------------------------------- what the operator agreed with the customer; the request itself stays as sent
alter table public.cake_orders
  add column if not exists payment_status text not null default 'none' check (payment_status in ('none', 'awaiting', 'paid', 'refunded')),
  add column if not exists payment_info text,
  add column if not exists paid_at timestamptz,
  add column if not exists paid_by uuid,
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_by uuid,
  add column if not exists confirmed_date date,
  add column if not exists confirmed_time time,
  add column if not exists price_adjustment numeric not null default 0,
  add column if not exists price_note text;
-- (staff cannot write these columns directly: their update right covers needs_change and staff_note only)

-- the preparation fee is set by the owner in the admin panel (it was a fixed 20); 20 until something else is saved
alter table public.cake_orders drop constraint if exists cake_orders_service_fee_check;
alter table public.cake_orders add constraint cake_orders_service_fee_check check (service_fee >= 0);
create or replace function public.cake_fee() returns numeric language sql stable security definer set search_path = public as $$
  select round(least(1000, greatest(0, coalesce((select (value->>'fee')::numeric from settings where key = 'sushi_cake'), 20))), 2);
$$;

-- account details for customers: readable by staff only, never part of cake_config()
insert into public.settings (key, value) values ('cake_payment', '{"info": ""}'::jsonb) on conflict (key) do nothing;

-- the agreed rule: at least 2 days ahead, for both branches, whatever is typed in the settings
create or replace function public.cake_config() returns jsonb language sql stable security definer set search_path = public as $$
  select c || jsonb_build_object('fee', cake_fee(), 'lead_days', greatest(2, coalesce((c->>'lead_days')::int, 2)))
    from (select coalesce((select value from settings where key = 'sushi_cake'), '{"enabled": false}'::jsonb) c) x;
$$;

-- ---------------------------------------------------------------- the order status can never run ahead of confirmation and payment
create or replace function public.cake_status_ok(p_order uuid, p_status text) returns text
language sql stable security definer set search_path = public as $$
  -- null = allowed (also for every order without a cake), otherwise the reason
  select case
    when p_status = 'cancelled' then null
    when p_status = 'new' then case when c.confirmed_at is not null then 'cake_state' end
    when c.confirmed_at is null then 'cake_unconfirmed'
    when p_status = 'confirmed' then case when c.payment_status <> 'awaiting' then 'cake_state' end
    when c.payment_status <> 'paid' then 'cake_unpaid'
  end from cake_orders c where c.order_id = p_order;
$$;
create or replace function public.cake_order_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if new.status is distinct from old.status then
    v := cake_status_ok(new.id, new.status);
    if v is not null then raise exception '%', v; end if;
  end if;
  return new;
end $$;
drop trigger if exists cake_order_guard on public.orders;
create trigger cake_order_guard before update of status on public.orders for each row execute function public.cake_order_guard();

-- ---------------------------------------------------------------- staff actions
-- Confirms (or, until it is paid, corrects) a cake order: branch, date, final price and what the customer needs to pay.
create or replace function public.cake_confirm(p_order uuid, p_branch text, p_date date, p_time text, p_total numeric, p_info text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o orders; c cake_orders;
  v_today date := (now() at time zone 'Asia/Baku')::date;
  v_time time; v_base numeric; v_adj numeric;
  v_info text := left(trim(coalesce(p_info, '')), 600);
  v_note text := nullif(left(trim(coalesce(p_note, '')), 200), '');
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into o from orders where id = p_order for update;
  select * into c from cake_orders where order_id = p_order for update;
  if c.id is null then raise exception 'cake_missing'; end if;
  if o.status not in ('new', 'confirmed') or c.payment_status not in ('none', 'awaiting') then raise exception 'cake_state'; end if;
  if not exists (select 1 from branches where id = p_branch and available) then raise exception 'invalid_branch'; end if;
  begin v_time := nullif(p_time, '')::time; exception when others then raise exception 'cake_date'; end;
  -- the 2-day rule counts from the day the customer sent the request
  if p_date is null or p_date < v_today or p_date > v_today + 365
     or p_date < (o.created_at at time zone 'Asia/Baku')::date + (cake_config()->>'lead_days')::int then raise exception 'cake_date'; end if;
  if p_total is null or p_total <> round(p_total, 2) or p_total <= o.delivery_fee or p_total > 10000 then raise exception 'cake_price'; end if;
  if v_info = '' then raise exception 'cake_payment_info'; end if;

  v_base := o.subtotal - c.price_adjustment;
  v_adj := p_total - (v_base - o.discount + o.delivery_fee);
  -- the difference is a line of its own, so the receipt and the operator's program always add up
  delete from order_items where order_id = p_order and product_id is null and product_name = 'Qiymət düzəlişi' and group_label = 'Sushi tortu';
  if v_adj <> 0 then
    insert into order_items (order_id, product_id, product_name, qty, unit_price, pieces, line_total, group_label)
    values (p_order, null, 'Qiymət düzəlişi', 1, v_adj, 0, v_adj, 'Sushi tortu');
  end if;
  update cake_orders set confirmed_at = coalesce(confirmed_at, now()), confirmed_by = auth.uid(), confirmed_date = p_date, confirmed_time = v_time,
    price_adjustment = v_adj, price_note = case when v_adj <> 0 then v_note end, payment_info = v_info, payment_status = 'awaiting', needs_change = false
   where id = c.id;
  update orders set status = 'confirmed', branch_id = p_branch, payment = 'online', subtotal = v_base + v_adj, total = p_total,
    notes = regexp_replace(notes, 'SUSHİ TORTU: [0-9.]+(, saat [0-9:]+)? \((tarix təsdiqlənməlidir|təsdiqlənib)\)',
      'SUSHİ TORTU: ' || to_char(p_date, 'DD.MM.YYYY') || coalesce(', saat ' || to_char(v_time, 'HH24:MI'), '') || ' (təsdiqlənib)')
   where id = p_order;
  return jsonb_build_object('status', 'confirmed', 'payment_status', 'awaiting', 'total', p_total, 'price_adjustment', v_adj);
end $$;

-- 'paid': the money has arrived, the order goes to preparation. 'awaiting': undo of a mistaken click, until the order
-- has reached the operator's program. 'refunded': the money of a cancelled order was returned.
create or replace function public.cake_payment(p_order uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; c cake_orders; v_status text;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into o from orders where id = p_order for update;
  select * into c from cake_orders where order_id = p_order for update;
  if c.id is null then raise exception 'cake_missing'; end if;
  v_status := o.status;
  if p_status = 'paid' and c.payment_status = 'awaiting' and o.status = 'confirmed' then
    v_status := 'preparing';
  elsif p_status = 'awaiting' and c.payment_status = 'paid' and o.status = 'preparing' and o.ops_claimed_at is null and o.ops_imported_at is null then
    v_status := 'confirmed';
  elsif p_status = 'refunded' and c.payment_status = 'paid' and o.status = 'cancelled' then
    null;
  else
    raise exception 'cake_state';
  end if;
  update cake_orders set payment_status = p_status,
    paid_at = case p_status when 'paid' then now() when 'awaiting' then null else paid_at end,
    paid_by = case p_status when 'paid' then auth.uid() when 'awaiting' then null else paid_by end
   where id = c.id;
  update orders set status = v_status where id = p_order and status is distinct from v_status;
  return jsonb_build_object('status', v_status, 'payment_status', p_status);
end $$;

revoke all on function public.cake_status_ok(uuid, text), public.cake_order_guard(),
  public.cake_confirm(uuid, text, date, text, numeric, text, text), public.cake_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.cake_confirm(uuid, text, date, text, numeric, text, text), public.cake_payment(uuid, text) to authenticated;

-- ---------------------------------------------------------------- customer tracking: payment details only between confirmation and payment
create or replace function public.track_order(p_token uuid) returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select case when o.status = 'cancelled' then
    jsonb_build_object('order_number', o.order_number, 'status', o.status, 'created_at', o.created_at,
                       'cancelled_at', o.status_times->>'cancelled')
    || case when c.id is null then '{}'::jsonb else jsonb_build_object('cake', jsonb_build_object('payment_status', c.payment_status)) end
  else jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'status_times', o.status_times, 'created_at', o.created_at,
    'customer_name', split_part(o.customer_name, ' ', 1), 'address', o.address, 'apartment', o.apartment,
    'zone_name', o.zone_name, 'branch', b.name, 'branch_phone', b.phone, 'payment', o.payment,
    'subtotal', o.subtotal, 'discount', o.discount, 'delivery_fee', o.delivery_fee, 'total', o.total, 'pieces', o.pieces,
    'promo_code', o.promo_code, 'notes', o.notes,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.product_name, 'qty', i.qty, 'unit_price', i.unit_price, 'line_total', i.line_total, 'group', i.group_label) order by i.id)
                       from order_items i where i.order_id = o.id), '[]'::jsonb))
    || case when c.id is null then '{}'::jsonb else jsonb_build_object('cake', jsonb_build_object(
      'payment_status', c.payment_status, 'confirmed_at', c.confirmed_at, 'paid_at', c.paid_at, 'price_note', c.price_note,
      'date', coalesce(c.confirmed_date, c.event_date),
      'time', coalesce(to_char(case when c.confirmed_at is null then c.event_time else c.confirmed_time end, 'HH24:MI'), ''),
      'payment_info', case when o.status = 'confirmed' and c.payment_status = 'awaiting' then c.payment_info end)) end end
  from orders o left join branches b on b.id = o.branch_id left join cake_orders c on c.order_id = o.id
  where o.track_token = p_token;
$function$;

-- a cake can be ordered up to 90 days ahead: finding it by number and phone works until a week after its day
create or replace function public.track_lookup(p_number bigint, p_phone text) returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare v uuid;
begin
  if not rl_hit('lookup:ip:' || rl_client_ip(), 20, 600) then raise exception 'rate_limited'; end if;
  if length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) < 9 then return null; end if;
  select track_token into v from orders
  where order_number = p_number
    and right(regexp_replace(phone, '\D', '', 'g'), 9) = right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 9)
    and (created_at > now() - interval '30 days'
         or exists (select 1 from cake_orders c where c.order_id = orders.id and coalesce(c.confirmed_date, c.event_date) > current_date - 7));
  return v;
end $function$;

-- ---------------------------------------------------------------- the operator's program (it shows one day at a time)
-- a cake order reaches it only when it is paid, on the day it is made; every other order exactly as before
create or replace function public.ops_pull_orders() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare v jsonb;
begin
  with c as (
    select id from orders
    where ops_imported_at is null and status <> 'cancelled'
      and (ops_claimed_at is null or ops_claimed_at < now() - interval '2 minutes')
      and case when exists (select 1 from cake_orders k where k.order_id = orders.id)
        then exists (select 1 from cake_orders k where k.order_id = orders.id and k.payment_status = 'paid'
                       and (now() at time zone 'Asia/Baku')::date - k.confirmed_date between 0 and 1)
        else created_at > now() - interval '2 days' end
    order by created_at limit 20
    for update skip locked
  ), u as (
    update orders o set ops_claimed_at = now() from c where o.id = c.id returning o.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id, 'number', u.order_number, 'created_at', u.created_at, 'name', u.customer_name, 'phone', u.phone,
      'address', u.address, 'apartment', u.apartment, 'zone', u.zone_name, 'branch_id', u.branch_id, 'notes', u.notes,
      'payment', u.payment, 'promo_code', u.promo_code, 'subtotal', u.subtotal, 'discount', u.discount,
      'delivery_fee', u.delivery_fee, 'total', u.total, 'pieces', u.pieces,
      'items', coalesce((select jsonb_agg(jsonb_build_object('pid', i.product_id, 'name', i.product_name, 'qty', i.qty, 'price', i.unit_price, 'group', i.group_label) order by i.id)
                         from order_items i where i.order_id = u.id), '[]'::jsonb)
    ) order by u.created_at), '[]'::jsonb) into v
  from u;
  return v;
end $function$;

-- a status that a cake order may not have yet is skipped, so one cake can never stop the other orders' updates
create or replace function public.ops_set_statuses(p jsonb) returns integer language plpgsql security definer set search_path to 'public' as $function$
declare x jsonb; s text; n int := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    s := case x->>'status' when 'new' then 'new' when 'sent' then 'confirmed' when 'cooking' then 'preparing'
           when 'ready' then 'ready' when 'onway' then 'on_the_way' when 'done' then 'completed' when 'cancel' then 'cancelled' else null end;
    if s is null then continue; end if;
    if cake_status_ok((x->>'id')::uuid, s) is not null then continue; end if;
    update orders set status = s where id = (x->>'id')::uuid and status is distinct from s;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $function$;

commit;
