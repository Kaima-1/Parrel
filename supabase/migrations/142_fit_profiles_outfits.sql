-- Parrel Fit profiles and saved outfits.
begin;
create table if not exists public.fit_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  measurements jsonb not null default '{}'::jsonb check (jsonb_typeof(measurements) = 'object'),
  fit_preference text not null default 'regular' check (fit_preference in ('slim','regular','relaxed')),
  consent_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.saved_outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists saved_outfits_user_idx on public.saved_outfits(user_id, updated_at desc);
alter table public.fit_profiles enable row level security;
alter table public.saved_outfits enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='fit_profiles' and policyname='Own fit profile') then
    create policy "Own fit profile" on public.fit_profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='saved_outfits' and policyname='Own outfits') then
    create policy "Own outfits" on public.saved_outfits for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
grant select, insert, update, delete on public.fit_profiles, public.saved_outfits to authenticated;
-- Paid purchases appear in the wardrobe automatically, including historical orders.
create or replace function public.fit_purchased_items()
returns table(product_id uuid, variant_id uuid, purchased_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select distinct on (i.product_id, i.variant_id) i.product_id, i.variant_id, o.paid_at
  from public.orders o join public.order_items i on i.order_id = o.id
  where o.buyer_id = auth.uid() and o.status in ('paid','packed','shipped','delivered','completed')
    and i.product_id is not null
  order by i.product_id, i.variant_id, o.paid_at desc nulls last
$$;
revoke all on function public.fit_purchased_items() from public, anon;
grant execute on function public.fit_purchased_items() to authenticated;
commit;
