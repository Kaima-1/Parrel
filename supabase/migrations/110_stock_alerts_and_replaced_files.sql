/* Patch 45. Back in stock alerts, and cleanup of pictures that were replaced (not only deleted). */

/* Part 1: people who want to know when an out of stock product returns */
create table if not exists public.stock_alerts (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.stock_alerts enable row level security;
drop policy if exists "stock alerts own" on public.stock_alerts;
create policy "stock alerts own" on public.stock_alerts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

/* Part 2: when stock returns, tell everyone who asked once, then clear their alert */
create or replace function public.notify_back_in_stock(p_product uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record; v_title text;
begin
  select title into v_title from public.products where id = p_product and published and not coalesce(admin_hidden, false);
  if v_title is null then return; end if;
  for r in delete from public.stock_alerts where product_id = p_product returning user_id loop
    perform public._notify(r.user_id, 'system', '"' || v_title || '" is back in stock.', '/product/' || p_product, null, 'system');
  end loop;
end;
$$;
revoke all on function public.notify_back_in_stock(uuid) from public, anon, authenticated;

create or replace function public.stock_alert_on_product()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(old.stock, 0) <= 0 and coalesce(new.stock, 0) > 0 then perform public.notify_back_in_stock(new.id); end if;
  return new;
end;
$$;
create or replace function public.stock_alert_on_variant()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(old.stock, 0) <= 0 and coalesce(new.stock, 0) > 0 then perform public.notify_back_in_stock(new.product_id); end if;
  return new;
end;
$$;
revoke all on function public.stock_alert_on_product() from public, anon, authenticated;
revoke all on function public.stock_alert_on_variant() from public, anon, authenticated;

drop trigger if exists products_stock_alert on public.products;
create trigger products_stock_alert after update of stock on public.products for each row execute function public.stock_alert_on_product();
drop trigger if exists variants_stock_alert on public.product_variants;
create trigger variants_stock_alert after update of stock on public.product_variants for each row execute function public.stock_alert_on_variant();

/* Part 3: queue the old file when a picture is replaced or removed. A problem here never blocks the edit. */
create or replace function public.queue_replaced_files()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text; o jsonb := to_jsonb(old); n jsonb := to_jsonb(new);
begin
  begin
    if tg_table_name = 'products' then
      insert into public.file_cleanup_queue (url)
      select u from unnest(coalesce(old.image_urls, '{}')) as u
       where u is not null and u <> '' and not (u = any (coalesce(new.image_urls, '{}')));
    else
      foreach k in array array['avatar_url', 'banner_url', 'logo_url', 'cover_url'] loop
        if (o ->> k) is not null and (o ->> k) <> '' and (o ->> k) is distinct from (n ->> k) then
          insert into public.file_cleanup_queue (url) values (o ->> k);
        end if;
      end loop;
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.queue_replaced_files() from public, anon, authenticated;

drop trigger if exists products_queue_replaced on public.products;
create trigger products_queue_replaced after update of image_urls on public.products for each row execute function public.queue_replaced_files();
drop trigger if exists profiles_queue_replaced on public.profiles;
create trigger profiles_queue_replaced after update on public.profiles for each row execute function public.queue_replaced_files();
drop trigger if exists stores_queue_replaced on public.stores;
create trigger stores_queue_replaced after update on public.stores for each row execute function public.queue_replaced_files();
