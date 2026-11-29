/* Patch 49. A security report for the admin console, a welcome notice for new accounts, and a support tool to look up an email. */

/* Part 1: a read only security report. It lists what could be unsafe, so the admin console can show it. It changes nothing. */
create or replace function public.admin_security_report()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return jsonb_build_object(
    'tables_without_rls', (
      select coalesce(jsonb_agg(c.relname order by c.relname), '[]'::jsonb)
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
    'open_functions', (
      select coalesce(jsonb_agg(p.proname order by p.proname), '[]'::jsonb)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')),
    'anon_can_write', (
      select coalesce(jsonb_agg(c.relname order by c.relname), '[]'::jsonb)
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
         and (has_table_privilege('anon', c.oid, 'insert') or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))),
    'open_write_policies', (
      select coalesce(jsonb_agg(jsonb_build_object('table', tablename, 'policy', policyname, 'command', cmd, 'roles', roles) order by tablename, policyname), '[]'::jsonb)
        from pg_policies
       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL') and (qual = 'true' or with_check = 'true'))
  );
end;
$$;
revoke all on function public.admin_security_report() from public, anon;
grant execute on function public.admin_security_report() to authenticated;

/* Part 2: a welcome notice for every new account. A problem here never blocks signing up. */
create or replace function public.welcome_new_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public._notify(new.id, 'system', 'Welcome to Parrel! Finish your profile, follow a few stores and save the products you love.', '/explore', null, 'system');
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.welcome_new_profile() from public, anon, authenticated;
drop trigger if exists profiles_welcome on public.profiles;
create trigger profiles_welcome after insert on public.profiles for each row execute function public.welcome_new_profile();

/* Part 3: support can look up the email of a person who wrote in. Every lookup is written to the audit log. */
create or replace function public.admin_get_user_email(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select email::text into v from auth.users where id = p_user;
  perform public._audit('view_email', 'user', p_user::text, '{}'::jsonb);
  return v;
end;
$$;
revoke all on function public.admin_get_user_email(uuid) from public, anon;
grant execute on function public.admin_get_user_email(uuid) to authenticated;
