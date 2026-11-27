-- 099_post_options.sql
-- Options a person can set when they share a post (the "More options" page). Safe to run more than once.
alter table public.posts add column if not exists location text;
alter table public.posts add column if not exists comments_off boolean not null default false;
alter table public.posts add column if not exists hide_like_count boolean not null default false;
