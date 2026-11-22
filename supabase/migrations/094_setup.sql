/* 094_setup.sql
   Records setup that was applied by hand in the SQL editor of the new project.
   Safe to run more than once. */

/* Function: signup trigger creates a profile row for every new auth user */
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
    new.raw_user_meta_data->>'display_name'
  );
  return new;
end;
$function$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


/* Function: turn on realtime for chat messages and orders */
do $$
declare
  t text;
begin
  foreach t in array array['messages', 'orders'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


/* Function: private bucket for verification documents */
insert into storage.buckets (id, name, public)
values ('verification', 'verification', false)
on conflict (id) do nothing;


/* Function: verification bucket policies, owner upload and owner or admin read */
drop policy if exists "verification upload own" on storage.objects;
create policy "verification upload own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "verification read own or admin" on storage.objects;
create policy "verification read own or admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'verification'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );


/* Function: order maintenance job every 10 minutes (skipped if the function is missing) */
do $$
begin
  if to_regprocedure('public.run_order_maintenance()') is null then
    raise notice 'public.run_order_maintenance() not found, skipping cron schedule';
    return;
  end if;

  create extension if not exists pg_cron;

  if not exists (select 1 from cron.job where jobname = 'parrel_order_maintenance') then
    perform cron.schedule(
      'parrel_order_maintenance',
      '*/10 * * * *',
      'select public.run_order_maintenance()'
    );
  end if;
end $$;
