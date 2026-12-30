-- Undo of phase 6: the price line as before and no public home_config(). The column and the settings row stay (nothing is deleted).
-- NOTE: a promotional price with an end date would then run on until it is removed by hand.
begin;
do $do$
declare f text; v text;
begin
  foreach f in array array['public.place_order(jsonb)', 'public.cake_quote(jsonb)'] loop
    v := pg_get_functiondef(f::regprocedure);
    execute replace(v, 'coalesce(case when v_prod.promo_until is null or v_prod.promo_until > now() then nullif(v_prod.promo_price, 0) end, v_prod.price)', 'coalesce(nullif(v_prod.promo_price, 0), v_prod.price)');
  end loop;
end $do$;
drop function if exists public.home_config();
commit;
