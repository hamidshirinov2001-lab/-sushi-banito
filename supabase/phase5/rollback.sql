-- Undo of phase 5: the previous functions, no trigger. The new columns stay (they hold what was agreed and paid), nothing is deleted.
-- Do not run it while cake orders are open: without the trigger nothing keeps an unpaid cake order out of preparation.
begin;
drop trigger if exists cake_order_guard on public.orders;
create or replace function public.cake_fee() returns numeric language sql immutable set search_path = public as $$ select 20::numeric $$;
create or replace function public.cake_config() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from settings where key = 'sushi_cake'), '{"enabled": false}'::jsonb) || jsonb_build_object('fee', cake_fee());
$$;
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
CREATE OR REPLACE FUNCTION public.track_order(p_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when o.status = 'cancelled' then
    jsonb_build_object('order_number', o.order_number, 'status', o.status, 'created_at', o.created_at,
                       'cancelled_at', o.status_times->>'cancelled')
  else jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'status_times', o.status_times, 'created_at', o.created_at,
    'customer_name', split_part(o.customer_name, ' ', 1), 'address', o.address, 'apartment', o.apartment,
    'zone_name', o.zone_name, 'branch', b.name, 'branch_phone', b.phone, 'payment', o.payment,
    'subtotal', o.subtotal, 'discount', o.discount, 'delivery_fee', o.delivery_fee, 'total', o.total, 'pieces', o.pieces,
    'promo_code', o.promo_code, 'notes', o.notes,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.product_name, 'qty', i.qty, 'unit_price', i.unit_price, 'line_total', i.line_total, 'group', i.group_label) order by i.id)
                       from order_items i where i.order_id = o.id), '[]'::jsonb)) end
  from orders o left join branches b on b.id = o.branch_id
  where o.track_token = p_token;
$function$;
create or replace function public.ops_pull_orders() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare v jsonb;
begin
  with c as (
    select id from orders
    where ops_imported_at is null and status <> 'cancelled'
      and (ops_claimed_at is null or ops_claimed_at < now() - interval '2 minutes')
      and created_at > now() - interval '2 days'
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


create or replace function public.ops_set_statuses(p jsonb) returns integer language plpgsql security definer set search_path to 'public' as $function$
declare x jsonb; s text; n int := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    s := case x->>'status' when 'new' then 'new' when 'sent' then 'confirmed' when 'cooking' then 'preparing'
           when 'ready' then 'ready' when 'onway' then 'on_the_way' when 'done' then 'completed' when 'cancel' then 'cancelled' else null end;
    if s is null then continue; end if;
    update orders set status = s where id = (x->>'id')::uuid and status is distinct from s;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $function$;


drop function if exists public.cake_confirm(uuid, text, date, text, numeric, text, text), public.cake_payment(uuid, text), public.cake_order_guard(), public.cake_status_ok(uuid, text);
commit;
