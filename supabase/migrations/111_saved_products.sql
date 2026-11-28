/* Patch 46. Saved products, with a notice when the price of a saved product drops. */

create table if not exists public.product_saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists product_saves_product_idx on public.product_saves (product_id);
create index if not exists product_saves_user_idx on public.product_saves (user_id, created_at desc);
alter table public.product_saves enable row level security;
drop policy if exists "product saves own" on public.product_saves;
create policy "product saves own" on public.product_saves for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

/* When a published product gets cheaper, tell the people who saved it. The seller never sees who saved it. */
create or replace function public.notify_price_drop()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.published and not coalesce(new.admin_hidden, false) and new.price < old.price and new.price > 0 then
    for r in select user_id from public.product_saves where product_id = new.id loop
      perform public._notify(r.user_id, 'system',
        '"' || new.title || '" dropped to ₦' || to_char(new.price / 100.0, 'FM999,999,990.00') || '.',
        '/product/' || new.id, null, 'system');
    end loop;
  end if;
  return new;
end;
$$;
revoke all on function public.notify_price_drop() from public, anon, authenticated;
drop trigger if exists products_price_drop on public.products;
create trigger products_price_drop after update of price on public.products for each row execute function public.notify_price_drop();
