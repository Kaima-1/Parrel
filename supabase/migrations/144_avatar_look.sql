alter table public.fit_profiles add column if not exists avatar jsonb not null default '{}'::jsonb;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text not null primary key);
alter table supabase_migrations.schema_migrations add column if not exists statements text[];
alter table supabase_migrations.schema_migrations add column if not exists name text;
insert into supabase_migrations.schema_migrations (version, name) values ('144', 'avatar_look') on conflict (version) do update set name = excluded.name;
