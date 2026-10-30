begin;

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  price integer not null check (price >= 0), -- smallest currency unit: kobo/cents
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep updated_at current whenever a row changes.
create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger stores_set_updated_at
before update on public.stores
for each row execute function public.set_updated_at();

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

alter table public.stores enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;

-- Anyone can read published stores; owners can also read their own stores.
create policy "Read published stores or own stores"
on public.stores for select
to anon, authenticated
using (published = true or (select auth.uid()) = owner_id);

create policy "Owners insert stores"
on public.stores for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "Owners update stores"
on public.stores for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Owners delete stores"
on public.stores for delete
to authenticated
using ((select auth.uid()) = owner_id);

-- Categories are readable by anyone. No client write policies are provided.
create policy "Read categories"
on public.categories for select
to anon, authenticated
using (true);

-- Anyone can read published products; the owning store owner can also read drafts.
create policy "Read published products or own products"
on public.products for select
to anon, authenticated
using (
  published = true
  or exists (
    select 1
    from public.stores s
    where s.id = products.store_id
      and s.owner_id = (select auth.uid())
  )
);

create policy "Store owners insert products"
on public.products for insert
to authenticated
with check (
  exists (
    select 1
    from public.stores s
    where s.id = products.store_id
      and s.owner_id = (select auth.uid())
  )
);

create policy "Store owners update products"
on public.products for update
to authenticated
using (
  exists (
    select 1
    from public.stores s
    where s.id = products.store_id
      and s.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.stores s
    where s.id = products.store_id
      and s.owner_id = (select auth.uid())
  )
);

create policy "Store owners delete products"
on public.products for delete
to authenticated
using (
  exists (
    select 1
    from public.stores s
    where s.id = products.store_id
      and s.owner_id = (select auth.uid())
  )
);

-- Grants permit table operations; RLS policies still determine which rows
-- each role can access.
grant usage on schema public to anon, authenticated;
grant all privileges on table
  public.stores,
  public.categories,
  public.products
to anon, authenticated;

commit;
