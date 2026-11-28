/* Patch 39. Review posts from completed orders (development guide 3.23), notices for support replies and hidden products,
   and a few indexes for the pages that read the most (guide 5.9). */

/* Part 1: a buyer can tag a post with a product they received. The database decides whether it counts as a verified purchase. */
alter table public.post_products add column if not exists verified_purchase boolean not null default false;

create or replace function public.user_received_product(p_user uuid, p_product uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
     where oi.product_id = p_product and o.buyer_id = p_user and o.status in ('delivered', 'completed')
  );
$$;
revoke all on function public.user_received_product(uuid, uuid) from public, anon;
grant execute on function public.user_received_product(uuid, uuid) to authenticated;

create or replace function public.set_post_product_verified()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.posts where id = new.post_id;
  new.verified_purchase := v_owner is not null and public.user_received_product(v_owner, new.product_id);
  return new;
end;
$$;
drop trigger if exists post_products_verified on public.post_products;
create trigger post_products_verified before insert on public.post_products for each row execute function public.set_post_product_verified();

drop policy if exists post_products_insert on public.post_products;
create policy post_products_insert on public.post_products for insert with check (
  exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
  and (
    exists (select 1 from public.products pr join public.stores s on s.id = pr.store_id where pr.id = product_id and s.owner_id = (select auth.uid()))
    or public.user_received_product((select auth.uid()), product_id)
  )
);

/* Part 2: notices. Support replies and admin product decisions now reach the person in their notifications. */
create or replace function public.admin_update_feedback(p_id uuid, p_status text, p_reply text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_reply text := nullif(trim(p_reply), '');
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status not in ('new', 'read', 'resolved') then raise exception 'Unknown status.'; end if;
  update public.feedback
     set status = p_status,
         admin_reply = coalesce(v_reply, admin_reply),
         replied_at = case when v_reply is not null then now() else replied_at end
   where id = p_id
  returning user_id into v_user;
  if v_reply is not null and v_user is not null then
    perform public._notify(v_user, 'system', 'The Parrel team replied to your message.', '/settings/help', null, 'system');
  end if;
  perform public._audit('feedback_' || p_status, 'feedback', p_id::text, jsonb_build_object('replied', v_reply is not null));
end;
$$;

create or replace function public.admin_set_product_hidden(p_product uuid, p_hidden boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text; v_note text := nullif(trim(p_note), '');
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.products
     set admin_hidden = p_hidden,
         admin_hidden_note = case when p_hidden then v_note else null end,
         published = case when p_hidden then false else published end
   where id = p_product
  returning title, store_id into v_title, v_owner;
  select owner_id into v_owner from public.stores where id = v_owner;
  if v_owner is not null then
    perform public._notify(v_owner, 'system',
      case when p_hidden then 'Parrel hid your product "' || coalesce(v_title, 'a product') || '"' || coalesce(': ' || v_note, '.')
           else 'Parrel restored your product "' || coalesce(v_title, 'a product') || '". You can publish it again.' end,
      '/dashboard/products', null, 'system');
  end if;
  perform public._audit(case when p_hidden then 'product_hidden' else 'product_restored' end, 'product', p_product::text, jsonb_build_object('note', p_note));
end;
$$;

/* Part 3: indexes for the dashboard counts, order item lookups and the product list */
create index if not exists orders_store_status_idx on public.orders (store_id, status);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);
create index if not exists products_store_published_idx on public.products (store_id, published, created_at desc);
