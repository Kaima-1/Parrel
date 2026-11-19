-- 090_pinned_posts.sql
-- Lets people pin up to 3 of their own posts to the top of their profile.
-- The limit of 3 is enforced in the app. Run once.

alter table public.posts add column if not exists pinned_at timestamptz;

create index if not exists posts_user_pinned_idx
  on public.posts (user_id, pinned_at)
  where pinned_at is not null;
