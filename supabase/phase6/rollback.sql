-- Undo of phase 6: both functions as they were before, no public home_config(). The column and the settings row stay (nothing is deleted).
-- Refuses while a promotional price has an end date, because without phase 6 that price would silently go on for ever.
-- In that case: admin -> Ana səhifə -> Endirimlər -> "Endirimi götür" for the products it names, then run this again.
-- ORDER: first bring back the previous site version, then run this. The previous site does not know end dates either, so the same check applies to it.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
do $do$
declare f text; v text; l text; n constant text := 'coalesce(case when v_prod.promo_until is null or v_prod.promo_until > now() then nullif(v_prod.promo_price, 0) end, v_prod.price)';
begin
  select string_agg(name, ', ' order by name) into l from public.products where promo_until is not null and coalesce(promo_price, 0) > 0;
  if l is not null then raise exception 'phase 6 rollback: remove these promotional prices first: %', l; end if;
  foreach f in array array['public.place_order(jsonb)', 'public.cake_quote(jsonb)'] loop
    v := pg_get_functiondef(f::regprocedure);
    if position(n in v) = 0 then continue; end if;
    execute replace(v, n, 'coalesce(nullif(v_prod.promo_price, 0), v_prod.price)');
    if (select md5(prosrc) from pg_proc where oid = f::regprocedure) not in ('b60a2040b612d8c0cebdbfeb48b8438c', '4b8a27d68c0265f3799133f90e7489c8') then raise exception 'phase 6 rollback: % is not the previous version', f; end if;
  end loop;
end $do$;
drop function if exists public.home_config();
notify pgrst, 'reload schema';
commit;
