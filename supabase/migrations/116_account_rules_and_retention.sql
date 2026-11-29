/* Patch 49. Rules for usernames and store links, and a fuller daily housekeeping job. */

/* Part 1: usernames. Whenever a username is changed it is made lowercase and must be 3 to 30 letters, numbers, full stops or underscores.
   Names kept for the Parrel team cannot be taken (admins are allowed). New accounts are not affected, only a change of username. */
create or replace function public.enforce_username_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if tg_op = 'UPDATE' and new.username is not distinct from old.username then return new; end if;
  v := lower(btrim(coalesce(new.username, '')));
  if v = '' then return new; end if;
  if v !~ '^[a-z0-9_.]{3,30}$' or v ~ '^[._]|[._]$' or v ~ '[._]{2,}' then
    raise exception 'A username is 3 to 30 letters, numbers, full stops or underscores.';
  end if;
  if v in ('admin', 'administrator', 'parrel', 'support', 'help', 'official', 'moderator', 'staff', 'system', 'root', 'security', 'billing', 'team', 'api') and not coalesce(public.is_admin(), false) then
    raise exception 'That username is kept for the Parrel team.';
  end if;
  new.username := v;
  return new;
end;
$$;
revoke all on function public.enforce_username_rules() from public, anon, authenticated;
drop trigger if exists profiles_username_rules on public.profiles;
create trigger profiles_username_rules before update of username on public.profiles for each row execute function public.enforce_username_rules();

/* Part 2: store links follow the same idea, with a hyphen allowed. Checked when a store is opened and when its link changes. */
create or replace function public.enforce_store_handle_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if tg_op = 'UPDATE' and new.handle is not distinct from old.handle then return new; end if;
  v := lower(btrim(coalesce(new.handle, '')));
  if v !~ '^[a-z0-9][a-z0-9_.-]{1,38}[a-z0-9]$' then
    raise exception 'A store link is 3 to 40 letters, numbers, full stops, hyphens or underscores.';
  end if;
  if v in ('admin', 'parrel', 'support', 'help', 'official', 'create', 'api', 'new') and not coalesce(public.is_admin(), false) then
    raise exception 'That store link is kept by Parrel.';
  end if;
  new.handle := v;
  return new;
end;
$$;
revoke all on function public.enforce_store_handle_rules() from public, anon, authenticated;
drop trigger if exists stores_handle_rules on public.stores;
create trigger stores_handle_rules before insert or update of handle on public.stores for each row execute function public.enforce_store_handle_rules();

/* Part 3: a fuller daily housekeeping job. It also removes stories after 2 days (their files go to the cleanup queue),
   old back in stock alerts, and errors nobody fixed for 90 days. */
create or replace function public.run_data_retention()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_notes integer := 0; v_errors integer := 0; v_digests integer := 0; v_stories integer := 0; v_alerts integer := 0; v_stale integer := 0;
begin
  insert into public.retention_runs (day) values (current_date) on conflict do nothing;
  if not found then return jsonb_build_object('skipped', true); end if;
  delete from public.notifications where is_read and created_at < now() - interval '90 days';
  get diagnostics v_notes = row_count;
  delete from public.client_errors where resolved and last_seen < now() - interval '30 days';
  get diagnostics v_errors = row_count;
  delete from public.client_errors where not resolved and last_seen < now() - interval '90 days';
  get diagnostics v_stale = row_count;
  delete from public.digest_runs where week_start < current_date - 180;
  get diagnostics v_digests = row_count;
  delete from public.stock_alerts where created_at < now() - interval '180 days';
  get diagnostics v_alerts = row_count;
  begin
    with gone as (delete from public.stories where created_at < now() - interval '2 days' returning media_url)
    insert into public.file_cleanup_queue (url) select media_url from gone where media_url is not null and media_url <> '';
    get diagnostics v_stories = row_count;
  exception when others then v_stories := 0;
  end;
  delete from public.retention_runs where day < current_date - 30;
  return jsonb_build_object('notifications', v_notes, 'errors', v_errors, 'stale_errors', v_stale, 'digests', v_digests, 'alerts', v_alerts, 'stories', v_stories);
end;
$$;
revoke all on function public.run_data_retention() from public, anon, authenticated;
grant execute on function public.run_data_retention() to service_role;
