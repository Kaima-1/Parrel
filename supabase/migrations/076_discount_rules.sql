/* 076_discount_rules.sql: expiry, minimum order, usage limits, one use per customer, single product codes, sale item exclusion, and no duplicate codes */

/* Part 1: new rule columns on discounts */
alter table public.discounts add column if not exists expires_at timestamptz;
alter table public.discounts add column if not exists min_order integer not null default 0;
alter table public.discounts add column if not exists max_uses integer;
alter table public.discounts add column if not exists uses_count integer not null default 0;
alter table public.discounts add column if not exists one_per_customer boolean not null default false;
alter table public.discounts add column if not exists product_id uuid references public.products(id) on delete cascade;
alter table public.discounts add column if not exists exclude_sale_items boolean not null default false;

/* Part 2: record who used which code, so one use per customer can be enforced */
create table if not exists public.discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references public.discounts(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists discount_redemptions_lookup_idx on public.discount_redemptions (discount_id, user_id);
alter table public.discount_redemptions enable row level security;

/* Part 3: stop duplicate codes in one store. Older duplicates are renamed and switched off first so nothing is lost */
update public.discounts d
   set code = d.code || '_' || r.rn, is_active = false
  from (
    select id, row_number() over (partition by store_id, upper(code) order by created_at, id) as rn
      from public.discounts
  ) r
 where r.id = d.id and r.rn > 1;
create unique index if not exists discounts_store_code_unique on public.discounts (store_id, upper(code));

/* Part 4: helper that applies every rule to a list of priced cart lines. Used by both the preview and the real order */
create or replace function public._apply_discount(p_store_id uuid, p_code text, p_user uuid, p_lines jsonb, p_lock boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  d record;
  v_total bigint;
  v_eligible bigint;
  v_amount bigint;
begin
  if p_lock then
    select * into d from public.discounts x
     where x.store_id = p_store_id and upper(x.code) = upper(trim(p_code)) and x.is_active = true
     limit 1 for update;
  else
    select * into d from public.discounts x
     where x.store_id = p_store_id and upper(x.code) = upper(trim(p_code)) and x.is_active = true
     limit 1;
  end if;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'That code is not valid for this store.');
  end if;
  if d.expires_at is not null and d.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'This code has expired.');
  end if;
  if d.max_uses is not null and d.uses_count >= d.max_uses then
    return jsonb_build_object('ok', false, 'error', 'This code has reached its usage limit.');
  end if;
  if d.one_per_customer and p_user is not null and exists (
    select 1 from public.discount_redemptions r where r.discount_id = d.id and r.user_id = p_user
  ) then
    return jsonb_build_object('ok', false, 'error', 'You have already used this code.');
  end if;

  select coalesce(sum((l->>'unit_price')::bigint * (l->>'quantity')::bigint), 0)
    into v_total
    from jsonb_array_elements(p_lines) l;

  if v_total < d.min_order then
    return jsonb_build_object('ok', false, 'error', 'This code needs a minimum order of ₦' || to_char(d.min_order / 100, 'FM999,999,999') || '.');
  end if;

  select coalesce(sum((l->>'unit_price')::bigint * (l->>'quantity')::bigint), 0)
    into v_eligible
    from jsonb_array_elements(p_lines) l
   where (d.product_id is null or (l->>'product_id')::uuid = d.product_id)
     and (not d.exclude_sale_items or not coalesce((l->>'on_sale')::boolean, false));

  if v_eligible <= 0 then
    return jsonb_build_object('ok', false, 'error', 'This code does not apply to the items in your cart.');
  end if;

  if d.discount_type = 'percentage' then
    v_amount := round(v_eligible * d.value::numeric / 100)::bigint;
  else
    v_amount := least(d.value::bigint, v_eligible);
  end if;

  return jsonb_build_object(
    'ok', true,
    'discount_id', d.id,
    'code', d.code,
    'discount_type', d.discount_type,
    'value', d.value,
    'amount', greatest(v_amount, 0)
  );
end;
$$;
revoke all on function public._apply_discount(uuid, text, uuid, jsonb, boolean) from public;

/* Part 5: preview function used by the Apply button. Replaces the version from 073 */
drop function if exists public.validate_discount(uuid, text, bigint);
create or replace function public.validate_discount(p_store_id uuid, p_code text, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_prod record;
  v_var record;
  v_price integer;
  v_lines jsonb := '[]'::jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Your cart is empty.');
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_prod from public.products p
     where p.id = (v_item->>'product_id')::uuid and p.store_id = p_store_id and p.published = true;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'An item in your cart is no longer available.');
    end if;
    v_var := null;
    if nullif(v_item->>'variant_id', '') is not null then
      select * into v_var from public.product_variants pv
       where pv.id = (v_item->>'variant_id')::uuid and pv.product_id = v_prod.id;
      if not found then
        return jsonb_build_object('ok', false, 'error', 'An option in your cart is no longer available.');
      end if;
    end if;
    v_price := coalesce(v_var.price, v_prod.price);
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_prod.id,
      'unit_price', v_price,
      'quantity', greatest(coalesce((v_item->>'quantity')::integer, 1), 1),
      'on_sale', (v_prod.compare_at_price is not null and v_prod.compare_at_price > v_price)
    );
  end loop;

  return public._apply_discount(p_store_id, p_code, auth.uid(), v_lines, false);
end;
$$;
revoke all on function public.validate_discount(uuid, text, jsonb) from public;
grant execute on function public.validate_discount(uuid, text, jsonb) to anon, authenticated;

/* Part 6: place_order, now using the full discount rules and counting each use */
create or replace function public.place_order(
  p_store_id uuid,
  p_items jsonb,
  p_zone_id uuid,
  p_code text,
  p_address text,
  p_phone text,
  p_payment_method text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  /* Change this to 'pending' when Paystack is added, so only the webhook can mark an order paid */
  v_initial_status constant text := 'paid';
  v_user uuid := auth.uid();
  v_vacation boolean;
  v_item jsonb;
  v_prod record;
  v_var record;
  v_qty integer;
  v_price integer;
  v_subtotal bigint := 0;
  v_lines jsonb := '[]'::jsonb;
  v_zone_count integer;
  v_zone_name text;
  v_shipping integer := 0;
  v_result jsonb;
  v_discount bigint := 0;
  v_discount_id uuid;
  v_total bigint;
  v_order_id uuid;
  v_ref text;
begin
  if v_user is null then
    raise exception 'Please sign in to place an order.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;
  if length(trim(coalesce(p_address, ''))) < 6 then
    raise exception 'Enter a full delivery address.';
  end if;
  if length(trim(coalesce(p_phone, ''))) < 7 then
    raise exception 'Add a valid phone number before ordering.';
  end if;

  select s.vacation_mode into v_vacation from public.stores s where s.id = p_store_id;
  if not found then
    raise exception 'This store could not be found.';
  end if;
  if coalesce(v_vacation, false) then
    raise exception 'This store is on a break and is not taking orders.';
  end if;

  /* Part 6a: price every line from the database and take the stock */
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 100 then
      raise exception 'Invalid quantity in your cart.';
    end if;

    select * into v_prod
      from public.products p
     where p.id = (v_item->>'product_id')::uuid
       and p.store_id = p_store_id
       and p.published = true
     for update;
    if not found then
      raise exception 'An item in your cart is no longer available.';
    end if;

    v_var := null;
    if nullif(v_item->>'variant_id', '') is not null then
      select * into v_var
        from public.product_variants pv
       where pv.id = (v_item->>'variant_id')::uuid
         and pv.product_id = v_prod.id
       for update;
      if not found then
        raise exception 'The option you chose for % is no longer available.', v_prod.title;
      end if;
      if coalesce(v_var.stock, 0) < v_qty then
        raise exception 'Not enough stock for % (%).', v_prod.title, v_var.name;
      end if;
      v_price := coalesce(v_var.price, v_prod.price);
      update public.product_variants set stock = stock - v_qty where id = v_var.id;
    else
      if exists (select 1 from public.product_variants pv where pv.product_id = v_prod.id) then
        raise exception 'Choose an option for %.', v_prod.title;
      end if;
      if coalesce(v_prod.stock, 0) < v_qty then
        raise exception 'Not enough stock for %.', v_prod.title;
      end if;
      v_price := v_prod.price;
      update public.products set stock = stock - v_qty where id = v_prod.id;
    end if;

    v_subtotal := v_subtotal + (v_price::bigint * v_qty);
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_prod.id,
      'variant_id', case when v_var is null then null else v_var.id end,
      'variant_name', case when v_var is null then null else v_var.name end,
      'quantity', v_qty,
      'unit_price', v_price,
      'on_sale', (v_prod.compare_at_price is not null and v_prod.compare_at_price > v_price)
    );
  end loop;

  /* Part 6b: delivery fee from the store's own delivery areas */
  select count(*) into v_zone_count from public.delivery_zones z where z.store_id = p_store_id;
  if v_zone_count > 0 then
    select z.name, z.fee into v_zone_name, v_shipping
      from public.delivery_zones z
     where z.id = p_zone_id and z.store_id = p_store_id;
    if not found then
      raise exception 'Choose a delivery area for this store.';
    end if;
  end if;

  /* Part 6c: discount code with every rule checked again, and the code row locked so usage limits cannot be beaten */
  if nullif(trim(coalesce(p_code, '')), '') is not null then
    v_result := public._apply_discount(p_store_id, p_code, v_user, v_lines, true);
    if not coalesce((v_result->>'ok')::boolean, false) then
      raise exception '%', v_result->>'error';
    end if;
    v_discount := (v_result->>'amount')::bigint;
    v_discount_id := (v_result->>'discount_id')::uuid;
  end if;

  v_total := greatest(v_subtotal + v_shipping - v_discount, 0);

  /* Part 6d: create the order and its lines */
  loop
    v_ref := 'ORD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.orders o where o.reference = v_ref);
  end loop;

  insert into public.orders (reference, buyer_id, total, status, shipping_address, payment_method, phone, shipping_fee, delivery_zone, discount_amount)
  values (v_ref, v_user, v_total::integer, v_initial_status, trim(p_address), p_payment_method, trim(p_phone), v_shipping, v_zone_name, v_discount::integer)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, variant_id, variant_name, quantity, unit_price)
  select v_order_id,
         (l->>'product_id')::uuid,
         nullif(l->>'variant_id', '')::uuid,
         l->>'variant_name',
         (l->>'quantity')::integer,
         (l->>'unit_price')::integer
    from jsonb_array_elements(v_lines) l;

  /* Part 6e: count the use of the code */
  if v_discount_id is not null then
    update public.discounts set uses_count = uses_count + 1 where id = v_discount_id;
    insert into public.discount_redemptions (discount_id, order_id, user_id) values (v_discount_id, v_order_id, v_user);
  end if;

  return jsonb_build_object(
    'order_id', v_order_id,
    'reference', v_ref,
    'subtotal', v_subtotal,
    'shipping', v_shipping,
    'discount', v_discount,
    'total', v_total
  );
end;
$$;
revoke all on function public.place_order(uuid, jsonb, uuid, text, text, text, text) from public;
grant execute on function public.place_order(uuid, jsonb, uuid, text, text, text, text) to authenticated;
