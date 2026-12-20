-- 7.0 fix — applied to production on 2026-12-20 with the owner's approval (migration fix_check_promo_volatile_7_0).
-- check_promo is declared STABLE, so PostgREST runs it in a read-only transaction. Inside, rl_hit() writes to
-- rate_limits, which fails with "cannot execute INSERT in a read-only transaction"; the site then shows
-- "Promo kod etibarsızdır" for every code, including BANITO10. Marking the function VOLATILE lets it run in a
-- normal transaction. No data changes. Rollback: alter function ... stable;
alter function public.check_promo(text, numeric) volatile;
