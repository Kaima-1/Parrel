-- 135_post_more_options.sql
-- More choices in the post "More options" section. Safe to run more than once.
alter table public.posts add column if not exists hide_share_count boolean not null default false;
alter table public.posts add column if not exists reposts_off boolean not null default false;
alter table public.posts add column if not exists hide_from_profile boolean not null default false;
