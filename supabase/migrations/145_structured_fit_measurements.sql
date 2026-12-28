/*
  Parrel Fit v1 — structured measurement profile and seller garment measurements.
  Additive migration: preserves legacy fit_profiles.measurements and products.size_guide.
  Apply after migration 144. No existing marketplace columns are removed.
*/

create table if not exists public.fit_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  measurements jsonb not null default '{}'::jsonb,
  fit_preference text not null default 'regular',
  details jsonb not null default '{}'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.fit_profiles
  add column if not exists measurement_data jsonb not null default '{}'::jsonb,
  add column if not exists profile_version integer not null default 1,
  add column if not exists measurement_definitions_version text not null default '0.2.0-draft',
  add column if not exists unit_preference text not null default 'cm';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fit_profiles_unit_preference_check') then
    alter table public.fit_profiles add constraint fit_profiles_unit_preference_check
      check (unit_preference in ('cm', 'in'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fit_profiles_measurement_data_object_check') then
    alter table public.fit_profiles add constraint fit_profiles_measurement_data_object_check
      check (jsonb_typeof(measurement_data) = 'object');
  end if;
end $$;

alter table public.fit_profiles enable row level security;
revoke all on public.fit_profiles from public, anon;
grant select, insert, update, delete on public.fit_profiles to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'fit_profiles' and policyname = 'fit_profiles_own'
  ) then
    create policy fit_profiles_own on public.fit_profiles
      for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

/* Product-level fit metadata. Existing size_guide remains untouched as a fallback. */
alter table public.products
  add column if not exists fit_category text,
  add column if not exists fit_construction jsonb not null default '{}'::jsonb,
  add column if not exists fit_intended_fit text,
  add column if not exists fit_material jsonb not null default '{}'::jsonb,
  add column if not exists fit_variant_measurements jsonb not null default '{}'::jsonb,
  add column if not exists fit_data_status text not null default 'unassessed';

do $$
begin
  if to_regclass('public.product_variants') is not null then
    alter table public.product_variants
      add column if not exists fit_measurements jsonb not null default '{}'::jsonb;
    if not exists (select 1 from pg_constraint where conname = 'product_variants_fit_measurements_object_check') then
      alter table public.product_variants add constraint product_variants_fit_measurements_object_check
        check (jsonb_typeof(fit_measurements) = 'object');
    end if;
    comment on column public.product_variants.fit_measurements is
      'Structured measurements for this exact product variant/size. Circumference points are stored as full circumference in cm.';
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_fit_category_check') then
    alter table public.products add constraint products_fit_category_check
      check (fit_category is null or fit_category in ('tops','shirts_blouses','trousers','dresses','skirts'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_fit_intended_fit_check') then
    alter table public.products add constraint products_fit_intended_fit_check
      check (fit_intended_fit is null or fit_intended_fit in ('fitted','regular','relaxed','oversized'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_fit_data_status_check') then
    alter table public.products add constraint products_fit_data_status_check
      check (fit_data_status in ('unassessed','basic','structured','verified'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_fit_json_objects_check') then
    alter table public.products add constraint products_fit_json_objects_check
      check (jsonb_typeof(fit_construction) = 'object' and jsonb_typeof(fit_material) = 'object' and jsonb_typeof(fit_variant_measurements) = 'object');
  end if;
end $$;

comment on column public.fit_profiles.measurement_data is
  'Versioned normalized body measurements. Each point retains entered value/unit, canonical cm, source and measured timestamp.';
comment on column public.products.fit_category is
  'Garment fit category; distinct from the marketplace browse category.';
comment on column public.products.fit_variant_measurements is
  'Stable backup keyed by variant name so fit data survives the current product editor variant-rebuild flow.';

create index if not exists products_fit_category_idx
  on public.products (fit_category) where fit_category is not null;
