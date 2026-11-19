-- 092_unique_post_views.sql
-- A post's view count now counts each person once, not every time the post scrolls past.
-- Signed in people are counted by account, signed out visitors by a key kept on their device.
-- The author's own views are not counted. Run once.
-- Note: this restarts every post's count from zero, because the old counts had no record of who viewed.

create table if not exists public.post_views (
  post_id    uuid not null references public.posts(id) on delete cascade,
  viewer     text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, viewer)
);

-- Row security on with no policies: nobody reads or writes this table directly, only the function below.
alter table public.post_views enable row level security;

drop function if exists public.record_post_view(uuid, text);

create function public.record_post_view(p_post_id uuid, p_viewer text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  added integer;
begin
  if p_viewer is null or length(p_viewer) = 0 then return; end if;

  -- The author looking at their own post does not count
  if exists (select 1 from public.posts where id = p_post_id and user_id::text = p_viewer) then return; end if;

  insert into public.post_views (post_id, viewer) values (p_post_id, p_viewer) on conflict do nothing;
  get diagnostics added = row_count;

  if added > 0 then
    update public.posts set views_count = coalesce(views_count, 0) + 1 where id = p_post_id;
  end if;
end;
$$;

revoke execute on function public.record_post_view(uuid, text) from public;
grant execute on function public.record_post_view(uuid, text) to anon, authenticated;

update public.posts p set views_count = (select count(*) from public.post_views v where v.post_id = p.id);
