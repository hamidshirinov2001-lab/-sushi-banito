-- LOCAL TEST DATABASES ONLY. schema.sql in this repo is behind production; this brings a local copy level with
-- production as read on 2026-12-29 (columns, checks, status trigger, management-program functions used in the tests).
alter table products add column if not exists source text not null default 'site';
alter table products drop constraint products_pieces_check, add constraint products_pieces_check check (pieces >= 0);
alter table orders add column if not exists payment text not null default 'cash' check (payment in ('cash','card','online')),
  add column if not exists track_token uuid not null default gen_random_uuid(), add column if not exists status_times jsonb not null default '{}',
  add column if not exists ops_claimed_at timestamptz, add column if not exists ops_imported_at timestamptz, add column if not exists ops_no text;
alter table orders drop constraint orders_status_check, add constraint orders_status_check
  check (status in ('new','confirmed','preparing','ready','on_the_way','completed','cancelled'));

CREATE OR REPLACE FUNCTION public.orders_status_time() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
begin
  if tg_op = 'INSERT' then
    new.status_times := coalesce(new.status_times, '{}'::jsonb) || jsonb_build_object(new.status, now());
  elsif new.status is distinct from old.status then
    new.status_times := coalesce(new.status_times, '{}'::jsonb) || jsonb_build_object(new.status, now());
  end if;
  return new;
end $function$;
create or replace trigger orders_status_time before insert or update of status on public.orders for each row execute function orders_status_time();

CREATE OR REPLACE FUNCTION public.ops_set_statuses(p jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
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
    description = excluded.description, active = excluded.active, sort = excluded.sort, is_placeholder = false, source = 'ops',
    in_builder = excluded.in_builder,
    visual = case when products.source = 'ops' then products.visual else excluded.visual end;
  get diagnostics ins = row_count;
  update products set active = false
   where active and (source = 'site' or (source = 'ops' and id not in (select x->>'id' from jsonb_array_elements(p) x)));
  get diagnostics off = row_count;
  return jsonb_build_object('upserted', ins, 'deactivated', off);
end $function$;
revoke all on function public.ops_sync_products(jsonb) from public, anon, authenticated;
grant execute on function public.ops_sync_products(jsonb) to service_role;
