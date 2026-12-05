-- 131_profile_stats_location.sql
-- Profile redesign: optional location, and which counts show on the profile row.
-- Default is followers only; Outfits is always shown as the last button.
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists show_followers boolean not null default true;
alter table public.profiles add column if not exists show_following boolean not null default false;
alter table public.profiles add column if not exists show_posts boolean not null default false;
