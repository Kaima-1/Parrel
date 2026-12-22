/* 142_fit_profiles_outfits.sql
   Parrel Fit: measurement profiles, saved outfits, and purchased wardrobe detection.
   Safe to run more than once. */

create table if not exists public.fit_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  measurements jsonb not null default '{}'::jsonb,
  fit_preference text not null default 'regular',
  details jsonb not null default '{}'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.fit_profiles add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.fit_profiles add column if not exists preferences jsonb not null default '{}'::jsonb;
alter table public.fit_profiles alter column measurements set default '{}'::jsonb;
alter table public.fit_profiles alter column fit_preference set default 'regular';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fit_profiles_fit_preference_check') then
    alter table public.fit_profiles add constraint fit_profiles_fit_preference_check check (fit_preference in ('slim', 'regular', 'relaxed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fit_profiles_json_objects_check') then
    alter table public.fit_profiles add constraint fit_profiles_json_objects_check check (
      jsonb_typeof(measurements) = 'object' and jsonb_typeof(details) = 'object' and jsonb_typeof(preferences) = 'object'
    );
  end if;
end $$;

alter table public.fit_profiles enable row level security;
revoke all on public.fit_profiles from public, anon;
grant select, insert, update, delete on public.fit_profiles to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'fit_profiles' and policyname = 'fit_profiles_own') then
    create policy fit_profiles_own on public.fit_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

create table if not exists public.saved_outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.saved_outfits add column if not exists updated_at timestamptz not null default now();
alter table public.saved_outfits alter column items set default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saved_outfits_name_length_check') then
    alter table public.saved_outfits add constraint saved_outfits_name_length_check check (char_length(trim(name)) between 1 and 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'saved_outfits_items_check') then
    alter table public.saved_outfits add constraint saved_outfits_items_check check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30);
  end if;
end $$;

create index if not exists saved_outfits_user_updated_idx on public.saved_outfits (user_id, updated_at desc);

alter table public.saved_outfits enable row level security;
revoke all on public.saved_outfits from public, anon;
grant select, insert, update, delete on public.saved_outfits to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'saved_outfits' and policyname = 'saved_outfits_own') then
    create policy saved_outfits_own on public.saved_outfits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

/* Kept for older clients: purchased product/variant refs for the signed-in buyer. */
create or replace function public.fit_purchased_items()
returns table(product_id uuid, variant_id uuid, purchased_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select oi.product_id, oi.variant_id, max(o.created_at) as purchased_at
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
   where o.buyer_id = auth.uid()
     and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')
     and oi.product_id is not null
   group by oi.product_id, oi.variant_id;
$$;

revoke all on function public.fit_purchased_items() from public, anon;
grant execute on function public.fit_purchased_items() to authenticated;

/* Wardrobe rows for auto-saved purchases, including snapshot data when a product was later removed. */
create or replace function public.fit_purchased_wardrobe()
returns table(
  product_id uuid,
  variant_id uuid,
  purchased_at timestamptz,
  title text,
  image_url text,
  variant_name text,
  category text,
  price integer,
  stock integer,
  published boolean,
  vacation_mode boolean,
  store_name text,
  store_handle text
)
language sql
security definer
set search_path = public
stable
as $$
  with bought as (
    select distinct on (oi.product_id, oi.variant_id)
      oi.product_id,
      oi.variant_id,
      oi.title as snapshot_title,
      oi.image_url as snapshot_image,
      oi.variant_name as snapshot_variant,
      oi.unit_price as snapshot_price,
      o.created_at
      from public.orders o
      join public.order_items oi on oi.order_id = o.id
     where o.buyer_id = auth.uid()
       and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')
       and oi.product_id is not null
     order by oi.product_id, oi.variant_id, o.created_at desc
  )
  select
    b.product_id,
    b.variant_id,
    b.created_at as purchased_at,
    coalesce(p.title, b.snapshot_title) as title,
    coalesce(p.image_urls[1], b.snapshot_image) as image_url,
    coalesce(pv.name, b.snapshot_variant) as variant_name,
    p.category,
    coalesce(pv.price, p.price, b.snapshot_price) as price,
    coalesce(pv.stock, p.stock) as stock,
    coalesce(p.published, false) as published,
    coalesce(s.vacation_mode, false) as vacation_mode,
    s.name as store_name,
    s.handle as store_handle
  from bought b
  left join public.products p on p.id = b.product_id
  left join public.product_variants pv on pv.id = b.variant_id
  left join public.stores s on s.id = p.store_id;
$$;

revoke all on function public.fit_purchased_wardrobe() from public, anon;
grant execute on function public.fit_purchased_wardrobe() to authenticated;
