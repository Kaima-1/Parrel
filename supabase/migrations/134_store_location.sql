-- Stores get a location, shown on the store page and edited in Store settings. Run this once in the Supabase SQL editor.
alter table public.stores add column if not exists location text;
