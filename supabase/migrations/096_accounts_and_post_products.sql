-- 096_accounts_and_post_products.sql
-- Personal and business accounts, and products attached to posts.

alter table public.profiles add column if not exists account_type text not null default 'personal';
alter table public.profiles drop constraint if exists profiles_account_type_check;
alter table public.profiles add constraint profiles_account_type_check check (account_type in ('personal', 'business'));

-- Anyone who already owns a store is a business account
update public.profiles p set account_type = 'business'
where exists (select 1 from public.stores s where s.owner_id = p.id);

-- Opening a store makes the account a business account
create or replace function public.stores_mark_business() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set account_type = 'business' where id = new.owner_id;
  return new;
end $$;
drop trigger if exists stores_mark_business_trg on public.stores;
create trigger stores_mark_business_trg after insert on public.stores for each row execute function public.stores_mark_business();

-- Products attached to a post
create table if not exists public.post_products (
  post_id uuid not null references public.posts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  primary key (post_id, product_id)
);
create index if not exists post_products_product_idx on public.post_products (product_id);
alter table public.post_products enable row level security;

drop policy if exists post_products_read on public.post_products;
create policy post_products_read on public.post_products for select using (true);

-- Only the post owner can attach, and only products from a store they own
drop policy if exists post_products_insert on public.post_products;
create policy post_products_insert on public.post_products for insert with check (
  exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
  and exists (select 1 from public.products pr join public.stores s on s.id = pr.store_id where pr.id = product_id and s.owner_id = (select auth.uid()))
);
drop policy if exists post_products_delete on public.post_products;
create policy post_products_delete on public.post_products for delete using (
  exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
);
