/* 087_security_audit.sql: guide item 5.1. Read only checks. Every write test is rolled back, so nothing in your data changes. Run it as the default postgres role in the SQL editor. The result table at the end is the report. */

/* Part 1: set up the report table */
drop table if exists _audit;
create temp table _audit (area text, object text, finding text, severity text);

/* Part 2: tables where row level security is switched off */
insert into _audit
select 'RLS off', c.relname::text, 'Row level security is OFF. Anyone with the public API key can read and write this table.', 'HIGH'
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;

/* Part 3: policies that let everyone through */
insert into _audit
select 'Policy', p.tablename || ' : ' || p.policyname,
       'Policy for ' || p.cmd || ' has a condition that is always true (roles: ' || p.roles::text || ').',
       case
         when p.cmd = 'SELECT' and p.tablename ~* 'order|message|conversation|payment|ledger|payout|address|card|notification|dispute|refund|report|admin|subscription|push|wallet|bank' then 'REVIEW'
         when p.cmd = 'SELECT' then 'INFO'
         else 'HIGH'
       end
  from pg_policies p
 where p.schemaname = 'public'
   and ((p.cmd = 'SELECT' and coalesce(p.qual, 'true') = 'true')
     or (p.cmd in ('UPDATE', 'DELETE', 'ALL') and coalesce(p.qual, 'true') = 'true')
     or (p.cmd in ('INSERT', 'UPDATE', 'ALL') and coalesce(p.with_check, 'true') = 'true' and p.cmd <> 'UPDATE'));

/* Part 4: policies that let signed out visitors write */
insert into _audit
select 'Policy', p.tablename || ' : ' || p.policyname,
       'Signed out visitors are allowed to ' || p.cmd || ' on this table. Confirm this is intended.', 'REVIEW'
  from pg_policies p
 where p.schemaname = 'public'
   and p.cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
   and (p.roles && array['anon'::name, 'public'::name]);

/* Part 5: database functions that run with owner powers */
insert into _audit
select 'Function', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
       'SECURITY DEFINER without a fixed search_path. It can be tricked into running someone else''s objects.', 'HIGH'
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef
   and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
   and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'));

insert into _audit
select 'Function', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
       'SECURITY DEFINER function that signed out visitors can call. Confirm it checks who is calling.', 'REVIEW'
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef
   and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
   and has_function_privilege('anon', p.oid, 'execute');

/* Part 6: views that skip row level security */
insert into _audit
select 'View', c.relname::text,
       'View runs with its owner''s rights, so it ignores row level security on the tables behind it.',
       case when has_table_privilege('anon', c.oid, 'select') then 'HIGH' else 'REVIEW' end
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and not coalesce(c.reloptions::text ilike '%security_invoker=true%', false);

/* Part 7: storage buckets and their policies */
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into _audit
    select 'Storage', b.name, 'Public bucket. Anyone with the link can read files in it, which is fine for product photos but not for private files.', 'INFO'
      from storage.buckets b where b.public;
    insert into _audit
    select 'Storage', p.policyname, 'Storage policy for ' || p.cmd || ' has a condition that is always true.', case when p.cmd = 'SELECT' then 'INFO' else 'HIGH' end
      from pg_policies p
     where p.schemaname = 'storage' and p.tablename = 'objects' and coalesce(p.qual, p.with_check, 'true') = 'true';
  end if;
end $$;

/* Part 8: attack simulation. For every table, act as a signed out visitor and as a signed in stranger who owns nothing. Writes are rolled back. */
do $$
declare
  t record;
  v_total bigint; v_anon bigint; v_auth bigint; v_del bigint; v_upd bigint;
  v_col text;
  v_stranger uuid := gen_random_uuid();
  v_private text := 'order|message|conversation|payment|ledger|payout|address|card|notification|dispute|refund|report|admin|subscription|push|wallet|bank|hidden|block';
  v_sev text;
begin
  for t in
    select c.relname::text as name, c.oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')
     order by 1
  loop
    execute format('select count(*) from public.%I', t.name) into v_total;
    v_anon := 0; v_auth := 0; v_del := 0; v_upd := 0;

    begin
      set local role anon;
      execute format('select count(*) from public.%I', t.name) into v_anon;
      reset role;
    exception when others then
      reset role; v_anon := -1;
    end;

    begin
      perform set_config('request.jwt.claim.sub', v_stranger::text, true);
      perform set_config('request.jwt.claims', json_build_object('sub', v_stranger, 'role', 'authenticated')::text, true);
      set local role authenticated;
      execute format('select count(*) from public.%I', t.name) into v_auth;
      reset role;
    exception when others then
      reset role; v_auth := -1;
    end;

    begin
      perform set_config('request.jwt.claim.sub', v_stranger::text, true);
      perform set_config('request.jwt.claims', json_build_object('sub', v_stranger, 'role', 'authenticated')::text, true);
      set local role authenticated;
      execute format('delete from public.%I', t.name);
      get diagnostics v_del = row_count;
      raise exception 'probe_rollback';
    exception when others then
      reset role;
      if sqlerrm <> 'probe_rollback' then v_del := -1; end if;
    end;

    select a.attname::text into v_col
      from pg_attribute a
     where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity = ''
     order by a.attnum limit 1;
    if v_col is not null then
      begin
        perform set_config('request.jwt.claim.sub', v_stranger::text, true);
        perform set_config('request.jwt.claims', json_build_object('sub', v_stranger, 'role', 'authenticated')::text, true);
        set local role authenticated;
        execute format('update public.%I set %I = %I', t.name, v_col, v_col);
        get diagnostics v_upd = row_count;
        raise exception 'probe_rollback';
      exception when others then
        reset role;
        if sqlerrm <> 'probe_rollback' then v_upd := -1; end if;
      end;
    end if;

    v_sev := case when t.name ~* v_private then 'HIGH' else 'INFO' end;
    if v_anon > 0 then
      insert into _audit values ('Read test', t.name, 'A signed out visitor can read ' || v_anon || ' of ' || v_total || ' rows.', v_sev);
    end if;
    if v_auth > 0 then
      insert into _audit values ('Read test', t.name, 'A signed in stranger can read ' || v_auth || ' of ' || v_total || ' rows.', v_sev);
    end if;
    if v_del > 0 then
      insert into _audit values ('Delete test', t.name, 'A signed in stranger could DELETE ' || v_del || ' rows (rolled back).', 'HIGH');
    end if;
    if v_upd > 0 then
      insert into _audit values ('Update test', t.name, 'A signed in stranger could UPDATE ' || v_upd || ' rows (rolled back).', 'HIGH');
    end if;
    if v_total = 0 and t.name ~* v_private then
      insert into _audit values ('Read test', t.name, 'Table is empty, so row tests could not prove anything. Policies above are the only check.', 'INFO');
    end if;
  end loop;
end $$;

/* Part 9: the report. HIGH first, then REVIEW, then INFO. */
insert into _audit
select 'Summary', 'all checks', (select count(*) from _audit where severity = 'HIGH') || ' HIGH, ' ||
       (select count(*) from _audit where severity = 'REVIEW') || ' REVIEW, ' ||
       (select count(*) from _audit where severity = 'INFO') || ' INFO', 'SUMMARY';

select severity, area, object, finding
  from _audit
 order by case severity when 'SUMMARY' then 0 when 'HIGH' then 1 when 'REVIEW' then 2 else 3 end, area, object;
