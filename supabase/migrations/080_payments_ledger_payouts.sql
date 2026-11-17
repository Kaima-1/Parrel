/* 080_payments_ledger_payouts.sql
   Patch 17, part 2 of 7. Platform settings, payments, the money ledger (append only), refunds, payout accounts and payouts.
   Run after 079. Safe to run more than once. */

/* Part 1: platform settings the admin can change */
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;
drop policy if exists "settings readable" on public.platform_settings;
create policy "settings readable" on public.platform_settings for select using (true);
insert into public.platform_settings (key, value) values
  ('payment_mode', '"test"'),            /* "test" marks orders paid at once. "paystack" waits for the Paystack webhook */
  ('commission_bps', '500'),             /* 500 = 5 percent of the item total */
  ('min_payout_kobo', '100000'),         /* smallest payout, in kobo (100000 = 1,000 naira) */
  ('dispute_window_days', '7'),
  ('review_requires_purchase', 'true')
on conflict (key) do nothing;

create or replace function public._setting(p_key text, p_default jsonb)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.platform_settings where key = p_key), p_default);
$$;
revoke all on function public._setting(text, jsonb) from public, anon, authenticated;

/* Part 2: payments. One row per checkout, which can cover orders from several stores */
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  amount integer not null default 0,
  currency text not null default 'NGN',
  provider text not null default 'test',
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'abandoned', 'amount_mismatch')),
  provider_id text,
  raw jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.payments enable row level security;
drop policy if exists "payments read own" on public.payments;
create policy "payments read own" on public.payments for select to authenticated using (user_id = auth.uid() or public.is_admin());

/* Part 3: the ledger. Every money movement is a row. Rows can never be edited or deleted. */
create table if not exists public.ledger_entries (
  id bigint generated always as identity primary key,
  order_id uuid references public.orders(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  entry_type text not null check (entry_type in ('payment_received', 'commission', 'seller_earning', 'payout', 'payout_reversal', 'refund', 'refund_reversal', 'commission_reversal', 'adjustment')),
  account text not null check (account in ('platform', 'seller')),
  amount integer not null,
  currency text not null default 'NGN',
  note text,
  created_at timestamptz not null default now()
);
create index if not exists ledger_store_idx on public.ledger_entries (store_id, created_at desc);
create index if not exists ledger_order_idx on public.ledger_entries (order_id);
create unique index if not exists ledger_once_per_order on public.ledger_entries (order_id, entry_type)
  where entry_type in ('payment_received', 'commission', 'seller_earning', 'refund', 'refund_reversal', 'commission_reversal');

create or replace function public.ledger_append_only()
returns trigger language plpgsql as $$
begin
  raise exception 'Ledger entries can never be changed or deleted.';
end;
$$;
drop trigger if exists ledger_no_change on public.ledger_entries;
create trigger ledger_no_change before update or delete on public.ledger_entries for each row execute function public.ledger_append_only();

alter table public.ledger_entries enable row level security;
drop policy if exists "ledger read own store" on public.ledger_entries;
create policy "ledger read own store" on public.ledger_entries for select to authenticated using (
  public.is_admin() or exists (select 1 from public.stores s where s.id = ledger_entries.store_id and s.owner_id = auth.uid())
);

/* Part 4: refunds */
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  amount integer not null,
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  reason text,
  provider_ref text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
alter table public.refunds enable row level security;
drop policy if exists "refunds read with order" on public.refunds;
create policy "refunds read with order" on public.refunds for select to authenticated using (exists (select 1 from public.orders o where o.id = refunds.order_id));

/* Part 5: payout accounts and payouts */
create table if not exists public.payout_accounts (
  store_id uuid primary key references public.stores(id) on delete cascade,
  bank_code text,
  bank_name text,
  account_number text,
  account_name text,
  recipient_code text,
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.payout_accounts enable row level security;
drop policy if exists "payout account read" on public.payout_accounts;
create policy "payout account read" on public.payout_accounts for select to authenticated using (
  public.is_admin() or exists (select 1 from public.stores s where s.id = payout_accounts.store_id and s.owner_id = auth.uid())
);
drop policy if exists "payout account insert" on public.payout_accounts;
create policy "payout account insert" on public.payout_accounts for insert to authenticated with check (
  exists (select 1 from public.stores s where s.id = payout_accounts.store_id and s.owner_id = auth.uid())
);
drop policy if exists "payout account update" on public.payout_accounts;
create policy "payout account update" on public.payout_accounts for update to authenticated using (
  exists (select 1 from public.stores s where s.id = payout_accounts.store_id and s.owner_id = auth.uid())
);

/* A seller can type their bank details, but only the server can mark them verified or attach the Paystack recipient */
create or replace function public.protect_payout_account()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.recipient_code := null;
      new.verified_at := null;
    else
      if new.account_number is distinct from old.account_number or new.bank_code is distinct from old.bank_code then
        new.recipient_code := null;
        new.verified_at := null;
      else
        new.recipient_code := old.recipient_code;
        new.verified_at := old.verified_at;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists payout_account_protect on public.payout_accounts;
create trigger payout_account_protect before insert or update on public.payout_accounts for each row execute function public.protect_payout_account();

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  amount integer not null check (amount > 0),
  status text not null default 'queued' check (status in ('queued', 'processing', 'success', 'failed')),
  reference text not null unique,
  transfer_code text,
  failure_reason text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payouts_store_idx on public.payouts (store_id, created_at desc);
alter table public.payouts enable row level security;
drop policy if exists "payouts read own" on public.payouts;
create policy "payouts read own" on public.payouts for select to authenticated using (
  public.is_admin() or exists (select 1 from public.stores s where s.id = payouts.store_id and s.owner_id = auth.uid())
);

/* Part 6: the full order status function, now with the money side.
   Paid: record the payment. Completed: record commission and the seller's earning.
   Cancelled after payment: open a refund. Refunded: record the refund and undo any earning. */
create or replace function public._set_order_status(p_order uuid, p_next text, p_note text, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  v_seller uuid;
  v_ref text;
  v_net integer;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found.'; end if;
  select s.owner_id into v_seller from public.stores s where s.id = o.store_id;
  v_ref := o.reference;
  v_net := o.total - o.commission_amount;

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

  /* Money */
  if p_next = 'paid' then
    insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
    values (p_order, o.store_id, 'payment_received', 'platform', o.total, 'Payment for order ' || v_ref)
    on conflict do nothing;
  elsif p_next = 'completed' then
    insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
    values (p_order, o.store_id, 'commission', 'platform', o.commission_amount, 'Commission on order ' || v_ref)
    on conflict do nothing;
    insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
    values (p_order, o.store_id, 'seller_earning', 'seller', v_net, 'Earning from order ' || v_ref)
    on conflict do nothing;
  elsif p_next = 'cancelled' and o.status in ('paid', 'packed') then
    insert into public.refunds (order_id, amount, reason) values (p_order, o.total, coalesce(p_note, 'Order cancelled after payment'))
    on conflict (order_id) do nothing;
  elsif p_next = 'refunded' then
    insert into public.refunds (order_id, amount, reason, status, processed_at) values (p_order, o.total, coalesce(p_note, 'Refunded'), 'processed', now())
    on conflict (order_id) do update set status = 'processed', processed_at = now();
    insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
    values (p_order, o.store_id, 'refund', 'platform', -o.total, 'Refund for order ' || v_ref)
    on conflict do nothing;
    if exists (select 1 from public.ledger_entries where order_id = p_order and entry_type = 'seller_earning') then
      insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
      values (p_order, o.store_id, 'refund_reversal', 'seller', -v_net, 'Earning taken back for refunded order ' || v_ref)
      on conflict do nothing;
      insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
      values (p_order, o.store_id, 'commission_reversal', 'platform', -o.commission_amount, 'Commission taken back for refunded order ' || v_ref)
      on conflict do nothing;
    end if;
  end if;

  /* Notifications */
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

/* Part 7: called by the Paystack webhook (service role only). Safe to call twice with the same reference. */
create or replace function public.mark_checkout_paid(p_ref text, p_amount integer, p_provider_id text, p_raw jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  pay public.payments%rowtype;
  r record;
  v_orders_total bigint;
begin
  select * into pay from public.payments where reference = p_ref for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown_reference'); end if;
  if pay.status = 'paid' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  select coalesce(sum(total), 0) into v_orders_total from public.orders where checkout_ref = p_ref;
  if p_amount is distinct from pay.amount or v_orders_total <> pay.amount then
    update public.payments set status = 'amount_mismatch', raw = p_raw where id = pay.id;
    return jsonb_build_object('ok', false, 'error', 'amount_mismatch', 'expected', pay.amount, 'received', p_amount);
  end if;
  update public.payments set status = 'paid', paid_at = now(), provider_id = p_provider_id, raw = p_raw where id = pay.id;
  for r in select id, status from public.orders where checkout_ref = p_ref loop
    if r.status = 'pending_payment' then
      perform public._set_order_status(r.id, 'paid', 'Payment confirmed by Paystack', null);
    elsif r.status = 'cancelled' then
      /* The money arrived after the order expired, so it is owed back */
      insert into public.refunds (order_id, amount, reason) select o.id, o.total, 'Paid after the order expired' from public.orders o where o.id = r.id
      on conflict (order_id) do nothing;
    end if;
  end loop;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.mark_checkout_paid(text, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.mark_checkout_paid(text, integer, text, jsonb) to service_role;

create or replace function public.mark_checkout_failed(p_ref text, p_status text)
returns void language sql security definer set search_path = public as $$
  update public.payments set status = case when p_status = 'abandoned' then 'abandoned' else 'failed' end
   where reference = p_ref and status = 'pending';
$$;
revoke all on function public.mark_checkout_failed(text, text) from public, anon, authenticated;
grant execute on function public.mark_checkout_failed(text, text) to service_role;

/* Part 8: seller balance. available = earned and not yet paid out. pending = paid orders that are not complete yet. */
create or replace function public.seller_balance(p_store uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_available bigint; v_pending bigint; v_paid_out bigint;
begin
  if not (public.is_admin() or exists (select 1 from public.stores s where s.id = p_store and s.owner_id = auth.uid())) then
    raise exception 'Not allowed.';
  end if;
  select coalesce(sum(amount), 0) into v_available from public.ledger_entries where store_id = p_store and account = 'seller';
  select coalesce(sum(total - commission_amount), 0) into v_pending from public.orders
   where store_id = p_store and status in ('paid', 'packed', 'shipped', 'delivered', 'refund_requested');
  select coalesce(-sum(amount), 0) into v_paid_out from public.ledger_entries where store_id = p_store and entry_type in ('payout', 'payout_reversal');
  return jsonb_build_object('available', v_available, 'pending', v_pending, 'paid_out', v_paid_out);
end;
$$;
revoke all on function public.seller_balance(uuid) from public, anon;
grant execute on function public.seller_balance(uuid) to authenticated;

/* Part 9: payouts. queue_payouts takes each store's available balance, records the payout in the ledger straight away
   (so it can never be paid twice), and returns what the server must send. Service role only. */
create or replace function public.queue_payouts(p_store uuid default null, p_min integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_min integer := coalesce(p_min, (public._setting('min_payout_kobo', '100000'::jsonb))::text::integer);
  v_available bigint;
  v_ref text;
  v_id uuid;
  v_out jsonb := '[]'::jsonb;
begin
  for r in
    select s.id as store_id, s.owner_id, a.recipient_code, a.account_number
      from public.stores s join public.payout_accounts a on a.store_id = s.id
     where a.account_number is not null and (p_store is null or s.id = p_store)
  loop
    perform 1 from public.stores where id = r.store_id for update;
    select coalesce(sum(amount), 0) into v_available from public.ledger_entries where store_id = r.store_id and account = 'seller';
    if v_available >= v_min and v_available > 0 then
      v_ref := 'payout-' || lower(substr(md5(random()::text || clock_timestamp()::text), 1, 16));
      insert into public.payouts (store_id, amount, reference) values (r.store_id, v_available::integer, v_ref) returning id into v_id;
      insert into public.ledger_entries (store_id, entry_type, account, amount, note)
      values (r.store_id, 'payout', 'seller', -v_available::integer, 'Payout ' || v_ref);
      v_out := v_out || jsonb_build_object('payout_id', v_id, 'store_id', r.store_id, 'amount', v_available, 'reference', v_ref, 'recipient_code', r.recipient_code);
    end if;
  end loop;
  return v_out;
end;
$$;
revoke all on function public.queue_payouts(uuid, integer) from public, anon, authenticated;
grant execute on function public.queue_payouts(uuid, integer) to service_role;

create or replace function public.mark_payout_result(p_reference text, p_success boolean, p_transfer_code text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.payouts%rowtype; v_owner uuid;
begin
  select * into p from public.payouts where reference = p_reference for update;
  if not found or p.status in ('success', 'failed') then return; end if;
  select owner_id into v_owner from public.stores where id = p.store_id;
  if p_success then
    update public.payouts set status = 'success', transfer_code = coalesce(p_transfer_code, transfer_code), paid_at = now() where id = p.id;
    perform public._notify(v_owner, 'payout', 'A payout of ' || to_char(p.amount / 100.0, 'FM999,999,990.00') || ' naira was sent to your bank account.', '/dashboard/payouts', null);
  else
    update public.payouts set status = 'failed', failure_reason = p_reason where id = p.id;
    insert into public.ledger_entries (store_id, entry_type, account, amount, note)
    values (p.store_id, 'payout_reversal', 'seller', p.amount, 'Payout ' || p.reference || ' failed and was returned to your balance');
    perform public._notify(v_owner, 'payout', 'A payout failed and was returned to your balance. ' || coalesce(p_reason, ''), '/dashboard/payouts', null);
  end if;
end;
$$;
revoke all on function public.mark_payout_result(text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.mark_payout_result(text, boolean, text, text) to service_role;

create or replace function public.set_payout_processing(p_reference text, p_transfer_code text)
returns void language sql security definer set search_path = public as $$
  update public.payouts set status = 'processing', transfer_code = coalesce(p_transfer_code, transfer_code) where reference = p_reference and status = 'queued';
$$;
revoke all on function public.set_payout_processing(text, text) from public, anon, authenticated;
grant execute on function public.set_payout_processing(text, text) to service_role;
