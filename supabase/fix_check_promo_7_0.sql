-- 7.0 fix — NOT APPLIED until the owner approves.
-- check_promo is declared STABLE, so PostgREST runs it in a read-only transaction. Inside, rl_hit() writes to
-- rate_limits, which fails with "cannot execute INSERT in a read-only transaction"; the site then shows
-- "Promo kod etibarsızdır" for every code, including BANITO10. Marking the function VOLATILE lets it run in a
-- normal transaction. No data changes. Rollback: alter function ... stable;
alter function public.check_promo(text, numeric) volatile;
