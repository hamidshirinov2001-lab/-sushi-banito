-- The owner's choices of 30 Dec 2026, to be run with the release after separate approval. The feature stays switched OFF.
-- Fee 20, every roll with a known piece count (Buritto is 1 piece and stays out), sets of 60+ pieces as before, writing on the cake.
-- Decorations stay off here until the owner has entered their real prices in the admin panel. Everything can be changed there.
update public.settings set value = value || jsonb_build_object('enabled', false, 'fee', 20, 'lead_days', 2,
  'products', (select jsonb_agg(id order by category, sort) from public.products
                where active and pieces >= 2 and (category = 'rolls' or (category = 'sets' and pieces >= 60 and name not ilike '%burger%'))),
  'inscription', '{"on": true, "max": 30}'::jsonb)
 where key = 'sushi_cake';
