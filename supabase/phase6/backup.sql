-- Full copy right before phase 6: every table, plus the text and rights of functions, policies and columns. READ ONLY, one statement = one consistent moment.
-- The result holds customer data: keep it outside this repository.
with d(t, j) as (values
  ('orders', (select coalesce(jsonb_agg(t order by t.created_at), '[]') from public.orders t)),
  ('order_items', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.order_items t)),
  ('cake_orders', (select coalesce(jsonb_agg(t order by t.created_at), '[]') from public.cake_orders t)),
  ('customers', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.customers t)),
  ('products', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.products t)),
  ('branches', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.branches t)),
  ('delivery_zones', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.delivery_zones t)),
  ('promo_codes', (select coalesce(jsonb_agg(t order by t.code), '[]') from public.promo_codes t)),
  ('campaigns', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.campaigns t)),
  ('settings', (select coalesce(jsonb_agg(t order by t.key), '[]') from public.settings t)),
  ('admins', (select coalesce(jsonb_agg(t order by t.user_id), '[]') from public.admins t)),
  ('site_events', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.site_events t)))
select jsonb_build_object('app', 'sushi-banito-site', 'created_at', now(),
  'counts', (select jsonb_object_agg(t, jsonb_array_length(j)) from d),
  'md5', (select jsonb_object_agg(t, md5(j::text)) from d),
  'schema', jsonb_build_object(
    'functions', (select jsonb_object_agg(p.oid::regprocedure::text, jsonb_build_object('def', pg_get_functiondef(p.oid), 'acl', p.proacl::text)) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'),
    'policies', (select jsonb_agg(to_jsonb(p) order by schemaname, tablename, policyname) from pg_policies p where p.schemaname in ('public', 'storage')),
    'columns', (select jsonb_agg(jsonb_build_object('t', table_name, 'c', column_name, 'type', data_type, 'null', is_nullable, 'def', column_default) order by table_name, ordinal_position) from information_schema.columns where table_schema = 'public'),
    'grants', (select jsonb_agg(relname || ' ' || coalesce(relacl::text, '') order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v')),
    'triggers', (select jsonb_agg(pg_get_triggerdef(t.oid) order by c.relname, t.tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace = 'public'::regnamespace)))
  || (select jsonb_object_agg(t, j) from d) as backup;
