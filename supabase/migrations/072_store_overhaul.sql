-- Patch 13: product categories and extra product fields, variant images, review photos and videos,
-- helpful votes on reviews, and extra store settings. Safe to run more than once.

-- Products
alter table public.products add column if not exists category text;
alter table public.products add column if not exists subcategory text;
alter table public.products add column if not exists brand text;
alter table public.products add column if not exists tags text[] default '{}';
alter table public.products add column if not exists low_stock_threshold integer default 5;
alter table public.products add column if not exists weight_grams integer;
alter table public.products add column if not exists size_guide text;
alter table public.products add column if not exists options jsonb;
alter table public.products add column if not exists featured boolean default false;
alter table public.products add column if not exists sale_ends_at timestamptz;
create index if not exists products_category_idx on public.products (category);

-- Variants: one picture and an SKU each
alter table public.product_variants add column if not exists image_url text;
alter table public.product_variants add column if not exists sku text;

-- Reviews: title, photos and videos, which option was bought
alter table public.product_reviews add column if not exists title text;
alter table public.product_reviews add column if not exists media_urls text[] default '{}';
alter table public.product_reviews add column if not exists variant_name text;

-- Helpful votes, like the App Store
create table if not exists public.review_helpful (
  review_id uuid not null references public.product_reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
alter table public.review_helpful enable row level security;
drop policy if exists "helpful readable" on public.review_helpful;
create policy "helpful readable" on public.review_helpful for select using (true);
drop policy if exists "helpful add own" on public.review_helpful;
create policy "helpful add own" on public.review_helpful for insert with check (auth.uid() = user_id);
drop policy if exists "helpful remove own" on public.review_helpful;
create policy "helpful remove own" on public.review_helpful for delete using (auth.uid() = user_id);

-- Store settings
alter table public.stores add column if not exists announcement text;
alter table public.stores add column if not exists return_policy text;
alter table public.stores add column if not exists contact_phone text;
alter table public.stores add column if not exists vacation_mode boolean default false;
