-- 097_hidden_posts_and_view_fix.sql
-- Part 1: the table behind "Not interested" (it never had a migration). Safe to run again.
create table if not exists public.hidden_posts (
  user_id    uuid not null references auth.users(id) on delete cascade,
  post_id    uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
alter table public.hidden_posts enable row level security;
drop policy if exists "hidden_posts_own" on public.hidden_posts;
create policy "hidden_posts_own" on public.hidden_posts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Part 2: make sure the unique view table and function from 092 exist, then recount every post from it.
create table if not exists public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  viewer text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, viewer)
);
alter table public.post_views enable row level security;

create or replace function public.record_post_view(p_post_id uuid, p_viewer text)
returns void language plpgsql security definer set search_path = public as $$
declare added integer;
begin
  if p_viewer is null or length(p_viewer) = 0 then return; end if;
  if exists (select 1 from public.posts where id = p_post_id and user_id::text = p_viewer) then return; end if;
  insert into public.post_views (post_id, viewer) values (p_post_id, p_viewer) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then update public.posts set views_count = coalesce(views_count, 0) + 1 where id = p_post_id; end if;
end; $$;
revoke execute on function public.record_post_view(uuid, text) from public;
grant execute on function public.record_post_view(uuid, text) to anon, authenticated;

update public.posts p set views_count = (select count(*) from public.post_views v where v.post_id = p.id);
