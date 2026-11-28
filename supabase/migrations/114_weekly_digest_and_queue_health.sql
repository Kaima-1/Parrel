/* Patch 48. A weekly summary for sellers, and a health check of the background queues for the admin console. */

/* Part 1: one row for each week the summary has gone out, so it can never be sent twice */
create table if not exists public.digest_runs (
  week_start date primary key,
  ran_at timestamptz not null default now(),
  sellers integer not null default 0
);
alter table public.digest_runs enable row level security;
revoke all on public.digest_runs from anon, authenticated;

/* Part 2: on Monday morning, tell each seller how last week went. The maintenance job calls this every few minutes and it only acts once a week.
   It is a notification, so it also becomes an email for people who have emails switched on. */
create or replace function public.send_weekly_seller_digest()
returns integer language plpgsql security definer set search_path = public as $$
declare v_week date := date_trunc('week', now())::date; r record; n integer := 0;
begin
  if now() < v_week + interval '6 hours' then return 0; end if;
  insert into public.digest_runs (week_start) values (v_week) on conflict do nothing;
  if not found then return 0; end if;
  for r in
    select s.owner_id, s.name,
           (select count(*) from public.orders o where o.store_id = s.id and o.created_at >= v_week - 7 and o.created_at < v_week
               and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')) as week_orders,
           (select coalesce(sum(o.total), 0) from public.orders o where o.store_id = s.id and o.created_at >= v_week - 7 and o.created_at < v_week
               and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')) as week_sales,
           (select count(*) from public.products p where p.store_id = s.id and p.published and coalesce(p.stock, 0) <= 3) as low_stock
      from public.stores s
     where s.published
  loop
    if r.week_orders > 0 or r.low_stock > 0 then
      perform public._notify(r.owner_id, 'system',
        'Your week at ' || r.name || ': ' || r.week_orders || ' order' || case when r.week_orders = 1 then '' else 's' end
          || ', ₦' || to_char(r.week_sales / 100.0, 'FM999,999,990.00') || ' in sales'
          || case when r.low_stock > 0 then '. ' || r.low_stock || ' product' || case when r.low_stock = 1 then ' is' else 's are' end || ' low on stock.' else '.' end,
        '/dashboard', null, 'system');
      n := n + 1;
    end if;
  end loop;
  update public.digest_runs set sellers = n where week_start = v_week;
  return n;
end;
$$;
revoke all on function public.send_weekly_seller_digest() from public, anon, authenticated;
grant execute on function public.send_weekly_seller_digest() to service_role;

/* Part 3: how the background queues look right now */
create or replace function public.admin_queue_health()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return jsonb_build_object(
    'emails_waiting', (select count(*) from public.notifications where emailed_at is null and type in ('order', 'dispute', 'payout', 'system') and created_at > now() - interval '1 day'),
    'files_waiting', (select count(*) from public.file_cleanup_queue),
    'open_errors', (select count(*) from public.client_errors where not resolved),
    'last_digest', (select max(week_start) from public.digest_runs)
  );
end;
$$;
revoke all on function public.admin_queue_health() from public, anon;
grant execute on function public.admin_queue_health() to authenticated;

/* Part 4: housekeeping, so the free database does not fill up. Once a day it removes old read notifications, old fixed errors and old summary records. */
create table if not exists public.retention_runs (
  day date primary key,
  ran_at timestamptz not null default now()
);
alter table public.retention_runs enable row level security;
revoke all on public.retention_runs from anon, authenticated;

create or replace function public.run_data_retention()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_notes integer; v_errors integer; v_digests integer;
begin
  insert into public.retention_runs (day) values (current_date) on conflict do nothing;
  if not found then return jsonb_build_object('skipped', true); end if;
  delete from public.notifications where is_read and created_at < now() - interval '90 days';
  get diagnostics v_notes = row_count;
  delete from public.client_errors where resolved and last_seen < now() - interval '30 days';
  get diagnostics v_errors = row_count;
  delete from public.digest_runs where week_start < current_date - 180;
  get diagnostics v_digests = row_count;
  delete from public.retention_runs where day < current_date - 30;
  return jsonb_build_object('notifications', v_notes, 'errors', v_errors, 'digests', v_digests);
end;
$$;
revoke all on function public.run_data_retention() from public, anon, authenticated;
grant execute on function public.run_data_retention() to service_role;

/* Part 5: an announcement from Parrel to everyone, shown in notifications. It is not emailed, and it can go out at most once every 30 minutes. */
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  link text,
  recipients integer not null default 0,
  sent_by uuid,
  sent_at timestamptz not null default now()
);
alter table public.broadcasts enable row level security;
revoke all on public.broadcasts from anon, authenticated;
grant select on public.broadcasts to authenticated;
drop policy if exists "broadcasts admin read" on public.broadcasts;
create policy "broadcasts admin read" on public.broadcasts for select to authenticated using (public.is_admin());

create or replace function public.admin_broadcast(p_message text, p_link text)
returns integer language plpgsql security definer set search_path = public as $$
declare v_msg text := left(trim(coalesce(p_message, '')), 200); v_link text := nullif(trim(coalesce(p_link, '')), ''); v_count integer;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if char_length(v_msg) < 5 then raise exception 'Write a message of at least 5 characters.'; end if;
  if v_link is not null and v_link !~ '^/[A-Za-z0-9/_.?=&#%-]*$' then raise exception 'The link must start with a slash, for example /explore.'; end if;
  if exists (select 1 from public.broadcasts where sent_at > now() - interval '30 minutes') then raise exception 'An announcement went out less than 30 minutes ago. Please wait.'; end if;
  insert into public.notifications (user_id, actor_id, type, message, link, order_id, is_read, emailed_at)
  select p.id, null, 'system', v_msg, v_link, null, false, now() from public.profiles p;
  get diagnostics v_count = row_count;
  insert into public.broadcasts (message, link, recipients, sent_by) values (v_msg, v_link, v_count, auth.uid());
  perform public._audit('broadcast', 'announcement', 'all', jsonb_build_object('message', v_msg, 'recipients', v_count));
  return v_count;
end;
$$;
revoke all on function public.admin_broadcast(text, text) from public, anon;
grant execute on function public.admin_broadcast(text, text) to authenticated;
