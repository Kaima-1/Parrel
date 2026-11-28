/* Patch 38. Free plan usage for the admin console (development guide 5.15): database size, stored files and the biggest tables,
   so the team sees a limit coming before it is reached. */

create or replace function public.admin_usage()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_db bigint; v_files bigint := 0; v_tables jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select pg_database_size(current_database()) into v_db;
  begin
    select coalesce(sum((metadata ->> 'size')::bigint), 0) into v_files from storage.objects;
  exception when others then v_files := 0;
  end;
  select coalesce(jsonb_agg(jsonb_build_object('name', t.relname, 'rows', t.n_live_tup, 'bytes', pg_total_relation_size(t.relid)) order by pg_total_relation_size(t.relid) desc), '[]'::jsonb)
    into v_tables
    from (select relid, relname, n_live_tup from pg_stat_user_tables where schemaname = 'public' order by pg_total_relation_size(relid) desc limit 8) t;
  return jsonb_build_object('db_bytes', v_db, 'files_bytes', v_files, 'tables', v_tables);
end;
$$;
revoke all on function public.admin_usage() from public, anon;
grant execute on function public.admin_usage() to authenticated;
