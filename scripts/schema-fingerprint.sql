-- Compare two databases that ran the same migrations: every row should match.
select 'functions' as kind, count(*)::int as n, md5(string_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' || p.prosecdef || regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\s+', '', 'g'), ',' order by n.nspname || p.proname || pg_get_function_identity_arguments(p.oid) collate "C")) as hash
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') and p.proname <> 'rls_auto_enable'
union all
select 'columns', count(*)::int, md5(string_agg(table_schema || table_name || column_name || data_type || is_nullable || coalesce(column_default,''), ',' order by (table_schema || table_name || column_name) collate "C"))
  from information_schema.columns where table_schema in ('public','private')
union all
select 'constraints', count(*)::int, md5(string_agg(conrelid::regclass::text || pg_get_constraintdef(oid), ',' order by (conrelid::regclass::text || pg_get_constraintdef(oid)) collate "C"))
  from pg_constraint where connamespace in ('public'::regnamespace, 'private'::regnamespace) and contype <> 'n'
union all
select 'indexes', count(*)::int, md5(string_agg(indexdef, ',' order by indexdef collate "C")) from pg_indexes where schemaname in ('public','private')
union all
select 'policies', count(*)::int, md5(string_agg(schemaname || tablename || policyname || cmd || array_to_string(roles, '+') || coalesce(qual,'') || coalesce(with_check,''), ',' order by (schemaname || tablename || policyname) collate "C"))
  from pg_policies where schemaname in ('public','storage')
union all
select 'triggers', count(*)::int, md5(string_agg(pg_get_triggerdef(t.oid), ',' order by pg_get_triggerdef(t.oid) collate "C"))
  from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace = 'public'::regnamespace
union all
select 'function_grants', count(*)::int, md5(string_agg(n.nspname || p.proname || r.rolname, ',' order by (n.nspname || p.proname || r.rolname) collate "C"))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace cross join pg_roles r
  where n.nspname in ('public','private') and r.rolname in ('anon','authenticated') and p.proname <> 'rls_auto_enable' and has_function_privilege(r.oid, p.oid, 'execute')
union all
select 'table_grants', count(*)::int, md5(string_agg(grantee || table_name || privilege_type, ',' order by (grantee || table_name || privilege_type) collate "C"))
  from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon','authenticated')
union all
select 'column_grants', count(*)::int, md5(string_agg(grantee || table_name || column_name || privilege_type, ',' order by (grantee || table_name || column_name || privilege_type) collate "C"))
  from information_schema.column_privileges where table_schema = 'public' and grantee in ('anon','authenticated')
order by 1
