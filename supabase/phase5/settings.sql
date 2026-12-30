-- The owner's choices of 30 Dec 2026, to be run with the release after separate approval. The feature stays switched OFF.
-- Fee 20, every roll with a known piece count (Buritto is 1 piece and stays out), sets of 60+ pieces as before, writing on the cake.
-- Decoration prices 3 / 4 / 6 are PROVISIONAL (cost not checked yet): they are filled in, but each decoration stays off until the
-- owner has confirmed its price. The topper is off by choice. Everything can be changed in the admin panel.
update public.settings set value = value || jsonb_build_object('enabled', false, 'fee', 20, 'lead_days', 2,
  'products', (select jsonb_agg(id order by category, sort) from public.products
                where active and pieces >= 2 and (category = 'rolls' or (category = 'sets' and pieces >= 60 and name not ilike '%burger%'))),
  'decorations', '[{"id": "topper", "name": "Ad günü topperi", "price": 0, "on": false},
                   {"id": "candles", "name": "Şamlar", "price": 3, "on": false},
                   {"id": "lettering", "name": "Yazı lövhəsi", "price": 4, "on": false},
                   {"id": "ornaments", "name": "Bayram bəzəkləri", "price": 6, "on": false}]'::jsonb,
  'inscription', '{"on": true, "max": 30}'::jsonb)
 where key = 'sushi_cake';
