/* Patch 42. Rebuild post view counting on a table this script owns.
   The old post_views table in the live database does not have the columns the earlier scripts assumed, so the counter
   was failing quietly and old counts could not be corrected. This script does not touch that table.
   Counts restart from zero, because the old numbers have no record of who viewed. Safe to run more than once. */

/* Part 1: one row per signed in account and post */
create table if not exists public.post_viewers (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_viewers_user_idx on public.post_viewers (user_id);
alter table public.post_viewers enable row level security;
revoke all on public.post_viewers from anon, authenticated;

/* Part 2: the counter. Only signed in accounts count, each once per post, and never the author. */
create or replace function public.record_post_view(p_post_id uuid, p_viewer text)
returns void language plpgsql security definer set search_path = public as $$
declare added integer; v_uid uuid := auth.uid();
begin
  if v_uid is null then return; end if;
  if exists (select 1 from public.posts where id = p_post_id and user_id = v_uid) then return; end if;
  insert into public.post_viewers (post_id, user_id) values (p_post_id, v_uid) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then update public.posts set views_count = coalesce(views_count, 0) + 1 where id = p_post_id; end if;
end;
$$;
revoke execute on function public.record_post_view(uuid, text) from public, anon;
grant execute on function public.record_post_view(uuid, text) to authenticated;

/* Part 3: set every post's number from the verified rows, so the old inflated numbers are replaced */
update public.posts p set views_count = (select count(*) from public.post_viewers v where v.post_id = p.id);
