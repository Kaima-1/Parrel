/* 079_order_lifecycle.sql
   Patch 17, part 1 of 7. Order statuses with valid transitions only, an order timeline, order notifications,
   notification settings, and the admin flag. Safe to run more than once. Run this first. */

/* Part 1: admin and account flags on profiles */
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists banned boolean not null default false;
alter table public.profiles add column if not exists suspended_until timestamptz;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;
grant execute on function public.is_admin() to anon, authenticated;

/* A person can edit their own profile, but must never be able to make themselves an admin or lift their own ban */
create or replace function public.protect_profile_flags()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := old.is_admin;
    new.banned := old.banned;
    new.suspended_until := old.suspended_until;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_protect_flags on public.profiles;
create trigger profiles_protect_flags before update on public.profiles for each row execute function public.protect_profile_flags();

/* Part 2: notifications can now carry a message and a link, and have no actor (orders, payouts, disputes) */
alter table public.notifications add column if not exists message text;
alter table public.notifications add column if not exists link text;
alter table public.notifications add column if not exists order_id uuid;
do $$
declare r record;
begin
  for r in select conname from pg_constraint where conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%type%' loop
    execute format('alter table public.notifications drop constraint %I', r.conname);
  end loop;
  begin
    alter table public.notifications alter column actor_id drop not null;
  exception when others then null;
  end;
end;
$$;

create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  orders boolean not null default true,
  social boolean not null default true,
  messages boolean not null default true,
  promotions boolean not null default false,
  email_orders boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
drop policy if exists "settings read own" on public.notification_settings;
create policy "settings read own" on public.notification_settings for select using (auth.uid() = user_id);
drop policy if exists "settings insert own" on public.notification_settings;
create policy "settings insert own" on public.notification_settings for insert with check (auth.uid() = user_id);
drop policy if exists "settings update own" on public.notification_settings;
create policy "settings update own" on public.notification_settings for update using (auth.uid() = user_id);

/* Internal helper: write an in app notification, unless the person turned that category off */
create or replace function public._notify(p_user uuid, p_type text, p_message text, p_link text, p_order uuid, p_category text default 'orders')
returns void language plpgsql security definer set search_path = public as $$
declare v_on boolean := true;
begin
  if p_user is null then return; end if;
  if p_category = 'orders' then
    select s.orders into v_on from public.notification_settings s where s.user_id = p_user;
  end if;
  if coalesce(v_on, true) then
    insert into public.notifications (user_id, actor_id, type, message, link, order_id, is_read)
    values (p_user, null, p_type, p_message, p_link, p_order, false);
  end if;
end;
$$;
revoke all on function public._notify(uuid, text, text, text, uuid, text) from public, anon, authenticated;

/* Part 3: new order columns */
alter table public.orders add column if not exists store_id uuid references public.stores(id) on delete set null;
alter table public.orders add column if not exists checkout_ref text;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists packed_at timestamptz;
alter table public.orders add column if not exists shipped_at timestamptz;
alter table public.orders add column if not exists delivered_at timestamptz;
alter table public.orders add column if not exists completed_at timestamptz;
alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.orders add column if not exists tracking_text text;
alter table public.orders add column if not exists tracking_url text;
alter table public.orders add column if not exists cancel_reason text;
alter table public.orders add column if not exists cancelled_by text;
alter table public.orders add column if not exists commission_bps integer not null default 0;
alter table public.orders add column if not exists commission_amount integer not null default 0;
create index if not exists orders_store_idx on public.orders (store_id, created_at desc);
create index if not exists orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index if not exists orders_checkout_ref_idx on public.orders (checkout_ref);
create index if not exists orders_status_idx on public.orders (status);

/* Keep a copy of what was bought, so history survives if a product is later deleted */
alter table public.order_items add column if not exists title text;
alter table public.order_items add column if not exists image_url text;
alter table public.order_items add column if not exists commission_bps integer not null default 0;

update public.orders o set store_id = x.store_id
  from (select distinct on (oi.order_id) oi.order_id, p.store_id from public.order_items oi join public.products p on p.id = oi.product_id order by oi.order_id) x
 where x.order_id = o.id and o.store_id is null;

update public.order_items oi set title = p.title, image_url = p.image_urls[1]
  from public.products p where p.id = oi.product_id and oi.title is null;

/* Part 4: statuses. Old orders are mapped onto the new list, then the list is enforced */
alter table public.orders drop constraint if exists orders_status_check;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'shipping_status') then
    execute $q$ update public.orders set status = case shipping_status when 'processing' then 'packed' when 'shipped' then 'shipped' when 'delivered' then 'delivered' when 'cancelled' then 'cancelled' else status end where shipping_status in ('processing', 'shipped', 'delivered', 'cancelled') $q$;
  end if;
end;
$$;
update public.orders set status = 'paid'
 where status not in ('pending_payment', 'paid', 'packed', 'shipped', 'delivered', 'completed', 'cancelled', 'refund_requested', 'refunded');
update public.orders set paid_at = coalesce(paid_at, created_at) where status <> 'pending_payment' and paid_at is null;
alter table public.orders alter column status set default 'pending_payment';
alter table public.orders add constraint orders_status_check
  check (status in ('pending_payment', 'paid', 'packed', 'shipped', 'delivered', 'completed', 'cancelled', 'refund_requested', 'refunded'));

/* Part 5: the order timeline */
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
alter table public.order_events enable row level security;
drop policy if exists "events read with order" on public.order_events;
create policy "events read with order" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_events.order_id));

/* Part 6: who can read orders. Orders can only be changed through transition_order below, never by a direct update */
drop policy if exists "Users can read orders" on public.orders;
drop policy if exists "orders_select" on public.orders;
create policy "orders_select" on public.orders for select to authenticated using (
  buyer_id = auth.uid()
  or exists (select 1 from public.stores s where s.id = orders.store_id and s.owner_id = auth.uid())
  or public.is_admin()
);
drop policy if exists "Sellers can update order status" on public.orders;

drop policy if exists "Users can read order items" on public.order_items;
drop policy if exists "order_items_select" on public.order_items;
create policy "order_items_select" on public.order_items for select to authenticated using (
  exists (
    select 1 from public.orders o
     where o.id = order_items.order_id
       and (o.buyer_id = auth.uid()
            or exists (select 1 from public.stores s where s.id = o.store_id and s.owner_id = auth.uid())
            or public.is_admin())
  )
);

/* Part 7: put stock back when an order is cancelled or never paid */
create or replace function public._restock_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select * from public.order_items where order_id = p_order loop
    if r.variant_id is not null then
      update public.product_variants set stock = stock + r.quantity where id = r.variant_id;
    elsif r.product_id is not null then
      update public.products set stock = stock + r.quantity where id = r.product_id;
    end if;
  end loop;
end;
$$;
revoke all on function public._restock_order(uuid) from public, anon, authenticated;

/* Part 8: the one place an order changes status. It logs the timeline and tells the people involved.
   The money side (ledger, refunds) is added in 080, which replaces this function with the full version. */
create or replace function public._set_order_status(p_order uuid, p_next text, p_note text, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  v_seller uuid;
  v_ref text;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found.'; end if;
  select s.owner_id into v_seller from public.stores s where s.id = o.store_id;
  v_ref := o.reference;

  update public.orders set
    status = p_next,
    paid_at = case when p_next = 'paid' then coalesce(paid_at, now()) else paid_at end,
    packed_at = case when p_next = 'packed' then now() else packed_at end,
    shipped_at = case when p_next = 'shipped' then now() else shipped_at end,
    delivered_at = case when p_next = 'delivered' then now() else delivered_at end,
    completed_at = case when p_next = 'completed' then now() else completed_at end,
    cancelled_at = case when p_next = 'cancelled' then now() else cancelled_at end,
    updated_at = now()
  where id = p_order;

  insert into public.order_events (order_id, status, note, actor_id) values (p_order, p_next, p_note, p_actor);

  if p_next = 'paid' then
    perform public._notify(o.buyer_id, 'order', 'Payment received for order #' || v_ref || '.', '/orders/' || p_order, p_order);
    perform public._notify(v_seller, 'order', 'New paid order #' || v_ref || '. Pack it and mark it shipped.', '/dashboard/orders', p_order);
  elsif p_next = 'packed' then
    perform public._notify(o.buyer_id, 'order', 'Your order #' || v_ref || ' has been packed.', '/orders/' || p_order, p_order);
  elsif p_next = 'shipped' then
    perform public._notify(o.buyer_id, 'order', 'Your order #' || v_ref || ' is on its way.', '/orders/' || p_order, p_order);
  elsif p_next = 'delivered' then
    perform public._notify(v_seller, 'order', 'The buyer confirmed delivery of order #' || v_ref || '.', '/dashboard/orders', p_order);
  elsif p_next = 'completed' then
    perform public._notify(o.buyer_id, 'order', 'Order #' || v_ref || ' is complete. Tell others what you think of it.', '/orders/' || p_order, p_order);
    perform public._notify(v_seller, 'order', 'Order #' || v_ref || ' is complete and counts towards your next payout.', '/dashboard/payouts', p_order);
  elsif p_next = 'cancelled' then
    perform public._notify(o.buyer_id, 'order', 'Order #' || v_ref || ' was cancelled.', '/orders/' || p_order, p_order);
    perform public._notify(v_seller, 'order', 'Order #' || v_ref || ' was cancelled.', '/dashboard/orders', p_order);
  elsif p_next = 'refund_requested' then
    perform public._notify(v_seller, 'order', 'The buyer asked for a refund on order #' || v_ref || '. Please respond.', '/dashboard/orders', p_order);
  elsif p_next = 'refunded' then
    perform public._notify(o.buyer_id, 'order', 'Order #' || v_ref || ' was refunded.', '/orders/' || p_order, p_order);
    perform public._notify(v_seller, 'order', 'Order #' || v_ref || ' was refunded to the buyer.', '/dashboard/orders', p_order);
  end if;
end;
$$;
revoke all on function public._set_order_status(uuid, text, text, uuid) from public, anon, authenticated;

/* Part 9: the function the app calls. It checks who is asking and only allows valid moves. */
create or replace function public.transition_order(
  p_order_id uuid,
  p_next text,
  p_note text default null,
  p_tracking_text text default null,
  p_tracking_url text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  v_user uuid := auth.uid();
  v_buyer boolean;
  v_seller boolean;
  v_admin boolean := public.is_admin();
begin
  if v_user is null then raise exception 'Please sign in.'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found.'; end if;
  v_buyer := o.buyer_id = v_user;
  v_seller := exists (select 1 from public.stores s where s.id = o.store_id and s.owner_id = v_user);
  if not (v_buyer or v_seller or v_admin) then raise exception 'You cannot change this order.'; end if;

  if p_next = 'packed' then
    if not (v_seller or v_admin) then raise exception 'Only the seller can mark an order packed.'; end if;
    if o.status <> 'paid' then raise exception 'Only a paid order can be marked packed.'; end if;
  elsif p_next = 'shipped' then
    if not (v_seller or v_admin) then raise exception 'Only the seller can mark an order shipped.'; end if;
    if o.status not in ('paid', 'packed') then raise exception 'This order cannot be marked shipped right now.'; end if;
    if length(trim(coalesce(p_tracking_text, '') || coalesce(p_tracking_url, ''))) < 3 then raise exception 'Add tracking details or a note on how it was sent.'; end if;
    update public.orders set tracking_text = nullif(trim(p_tracking_text), ''), tracking_url = nullif(trim(p_tracking_url), '') where id = p_order_id;
  elsif p_next = 'delivered' then
    if not (v_buyer or v_admin) then raise exception 'Only the buyer can confirm delivery.'; end if;
    if o.status <> 'shipped' then raise exception 'Only a shipped order can be confirmed as delivered.'; end if;
  elsif p_next = 'completed' then
    if not (v_buyer or v_admin) then raise exception 'Only the buyer can complete an order.'; end if;
    if o.status not in ('shipped', 'delivered') then raise exception 'This order cannot be completed yet.'; end if;
  elsif p_next = 'cancelled' then
    if v_seller or v_admin then
      if o.status not in ('pending_payment', 'paid', 'packed') then raise exception 'This order can no longer be cancelled by the seller.'; end if;
      if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Give a reason for cancelling.'; end if;
    else
      if o.status not in ('pending_payment', 'paid') then raise exception 'This order is already being prepared, so it cannot be cancelled. Message the seller.'; end if;
    end if;
    update public.orders set cancel_reason = nullif(trim(coalesce(p_note, '')), ''), cancelled_by = case when v_buyer then 'buyer' when v_seller then 'seller' else 'admin' end where id = p_order_id;
    perform public._restock_order(p_order_id);
  else
    raise exception 'That status change is not allowed.';
  end if;

  perform public._set_order_status(p_order_id, p_next, p_note, v_user);
  return jsonb_build_object('ok', true, 'status', p_next);
end;
$$;
revoke all on function public.transition_order(uuid, text, text, text, text) from public, anon;
grant execute on function public.transition_order(uuid, text, text, text, text) to authenticated;

/* Part 10: housekeeping. Cancel orders unpaid after 30 minutes, and complete orders the buyer never confirmed.
   Replaced with the full version in 080 once payments exist. */
create or replace function public.run_order_maintenance()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; v_cancelled int := 0; v_completed int := 0;
begin
  for r in select id from public.orders where status = 'pending_payment' and created_at < now() - interval '30 minutes' loop
    perform public._restock_order(r.id);
    update public.orders set cancel_reason = 'Payment was not received in 30 minutes.', cancelled_by = 'system' where id = r.id;
    perform public._set_order_status(r.id, 'cancelled', 'Payment was not received in 30 minutes.', null);
    v_cancelled := v_cancelled + 1;
  end loop;
  for r in select id from public.orders
            where (status = 'shipped' and shipped_at < now() - interval '7 days')
               or (status = 'delivered' and delivered_at < now() - interval '2 days') loop
    perform public._set_order_status(r.id, 'completed', 'Completed automatically because no problem was reported.', null);
    v_completed := v_completed + 1;
  end loop;
  return jsonb_build_object('cancelled', v_cancelled, 'completed', v_completed);
end;
$$;
revoke all on function public.run_order_maintenance() from public, anon, authenticated;
grant execute on function public.run_order_maintenance() to service_role;

/* Part 11: run the housekeeping every 10 minutes when pg_cron is available. If it is not, the app route
   /api/cron/maintenance does the same job and the GitHub Action calls it. */
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('parrel_order_maintenance', '*/10 * * * *', 'select public.run_order_maintenance()');
exception when others then
  raise notice 'pg_cron is not enabled. Use the /api/cron/maintenance route instead.';
end;
$$;

/* Part 12: let the order page update live when the seller changes the status */
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when others then
  raise notice 'orders is already published for realtime, or realtime is not enabled.';
end;
$$;
