-- Phase 6: homepage managed from the admin panel (campaign banners, Instagram, promo line) and an optional end of a promotional price.
-- ADDITIVE: one empty column on products, one row in "settings", one new function. No price, order or customer is changed.
-- place_order and cake_quote keep every line except the one that picks the price. While promo_until is empty the result is the same as before.
-- NOT APPLIED to production: needs the owner's approval. Undo: rollback.sql
begin;
set local lock_timeout = '5s'; -- never wait behind a running order: give up and try again
set local statement_timeout = '60s';

alter table public.products add column if not exists promo_until timestamptz;
comment on column public.products.promo_until is 'end of promo_price; empty = until it is removed';

do $do$
declare f text; v text; c constant text := 'coalesce(nullif(v_prod.promo_price, 0), v_prod.price)';
  n constant text := 'coalesce(case when v_prod.promo_until is null or v_prod.promo_until > now() then nullif(v_prod.promo_price, 0) end, v_prod.price)';
begin
  foreach f in array array['public.place_order(jsonb)', 'public.cake_quote(jsonb)'] loop
    v := pg_get_functiondef(f::regprocedure);
    if position(n in v) > 0 then continue; end if; -- already applied
    -- exactly the versions this was tested with (production, 30.12.2026); anything newer must be looked at first
    if (select md5(prosrc) from pg_proc where oid = f::regprocedure) not in ('b60a2040b612d8c0cebdbfeb48b8438c', '4b8a27d68c0265f3799133f90e7489c8') then raise exception 'phase 6: % has changed since the check', f; end if;
    if (length(v) - length(replace(v, c, ''))) / length(c) <> 1 then raise exception 'phase 6: unexpected text in %', f; end if;
    execute replace(v, c, n);
  end loop;
end $do$;

insert into public.settings (key, value) values ('home', '{"banners": [], "instagram": "@sushibanito.az", "promo": "BANITO10"}'::jsonb) on conflict (key) do nothing;

-- what visitors may read: switched-on banners, the Instagram address, and the chosen promo code only while it is really valid
create or replace function public.home_config() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'banners', coalesce((select jsonb_agg(jsonb_build_object('id', b->'id', 'title', b->'title', 'text', coalesce(b->>'text', ''), 'button', coalesce(b->>'button', ''), 'href', coalesce(b->>'href', '/menu/'),
                                  'imageUrl', b->'imageUrl', 'imageMeta', case when jsonb_typeof(b->'imageMeta') = 'object' then (b->'imageMeta') - '{original,originalBucket}'::text[] end) order by n) from jsonb_array_elements(case when jsonb_typeof(v->'banners') = 'array' then v->'banners' else '[]' end) with ordinality t(b, n)
                          where b->>'active' = 'true' and trim(coalesce(b->>'title', '')) <> ''), '[]'::jsonb),
    'instagram', v->>'instagram', -- null = no such row: the site then shows its built-in account; '' = hidden by the owner
    'promo', (select jsonb_build_object('code', p.code, 'type', p.type, 'value', p.value, 'min_order', p.min_order, 'first_order_only', p.first_order_only, 'expires_at', p.expires_at)
                from promo_codes p where p.code = upper(trim(v->>'promo')) and p.active and (p.expires_at is null or p.expires_at > now())))
  from (select coalesce((select value from settings where key = 'home'), '{}'::jsonb) v) x;
$$;
revoke all on function public.home_config() from public, anon, authenticated;
grant execute on function public.home_config() to anon, authenticated, service_role;

notify pgrst, 'reload schema'; -- the site can call home_config() at once
commit;
