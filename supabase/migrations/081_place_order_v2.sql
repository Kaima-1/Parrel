/* 081_place_order_v2.sql
   Patch 17, part 3 of 7. place_order now: creates the order as pending payment, records the commission and a copy of what was bought,
   links every order of one checkout to a single payment, and (in test mode) marks it paid at once.
   In paystack mode the order stays pending until the Paystack webhook confirms the money.
   Run after 080. Safe to run more than once. */

drop function if exists public.place_order(uuid, jsonb, uuid, text, text, text, text);

create or replace function public.place_order(
  p_store_id uuid,
  p_items jsonb,
  p_zone_id uuid,
  p_code text,
  p_address text,
  p_phone text,
  p_payment_method text,
  p_checkout_ref text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_mode text := trim(both '"' from (public._setting('payment_mode', '"test"'::jsonb))::text);
  v_bps integer := (public._setting('commission_bps', '500'::jsonb))::text::integer;
  v_banned boolean;
  v_suspended timestamptz;
  v_vacation boolean;
  v_item jsonb;
  v_prod record;
  v_var_id uuid;
  v_var_name text;
  v_var_price integer;
  v_var_stock integer;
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
  v_commission integer;
  v_order_id uuid;
  v_ref text;
  v_checkout text;
  v_rows integer;
begin
  if v_user is null then
    raise exception 'Please sign in to place an order.';
  end if;
  select p.banned, p.suspended_until into v_banned, v_suspended from public.profiles p where p.id = v_user;
  if coalesce(v_banned, false) or (v_suspended is not null and v_suspended > now()) then
    raise exception 'Your account cannot place orders right now.';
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

  /* Price every line from the database and take the stock */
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

    v_var_id := null;
    v_var_name := null;
    v_var_price := null;
    v_var_stock := null;
    if nullif(v_item->>'variant_id', '') is not null then
      select pv.id, pv.name, pv.price, pv.stock
        into v_var_id, v_var_name, v_var_price, v_var_stock
        from public.product_variants pv
       where pv.id = (v_item->>'variant_id')::uuid
         and pv.product_id = v_prod.id
       for update;
      if not found then
        raise exception 'The option you chose for % is no longer available.', v_prod.title;
      end if;
      if coalesce(v_var_stock, 0) < v_qty then
        raise exception 'Not enough stock for % (%).', v_prod.title, v_var_name;
      end if;
      v_price := coalesce(v_var_price, v_prod.price);
      update public.product_variants set stock = stock - v_qty where id = v_var_id;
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
      'variant_id', v_var_id,
      'variant_name', v_var_name,
      'quantity', v_qty,
      'unit_price', v_price,
      'title', v_prod.title,
      'image_url', v_prod.image_urls[1],
      'on_sale', (v_prod.compare_at_price is not null and v_prod.compare_at_price > v_price)
    );
  end loop;

  /* Delivery fee from the store's own delivery areas */
  select count(*) into v_zone_count from public.delivery_zones z where z.store_id = p_store_id;
  if v_zone_count > 0 then
    select z.name, z.fee into v_zone_name, v_shipping
      from public.delivery_zones z
     where z.id = p_zone_id and z.store_id = p_store_id;
    if not found then
      raise exception 'Choose a delivery area for this store.';
    end if;
  end if;

  /* Discount code, every rule checked again with the code row locked */
  if nullif(trim(coalesce(p_code, '')), '') is not null then
    v_result := public._apply_discount(p_store_id, p_code, v_user, v_lines, true);
    if not coalesce((v_result->>'ok')::boolean, false) then
      raise exception '%', v_result->>'error';
    end if;
    v_discount := (v_result->>'amount')::bigint;
    v_discount_id := (v_result->>'discount_id')::uuid;
  end if;

  v_total := greatest(v_subtotal + v_shipping - v_discount, 0);
  /* Commission is a share of the item total after the discount. Delivery fees go to the seller in full. */
  v_commission := round(greatest(v_subtotal - v_discount, 0) * v_bps / 10000.0)::integer;

  v_checkout := coalesce(nullif(trim(coalesce(p_checkout_ref, '')), ''), 'CHK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 12)));

  /* One payment row per checkout. A reference can only be added to by the person who started it. */
  insert into public.payments (reference, user_id, amount, provider, status)
  values (v_checkout, v_user, v_total::integer, case when v_mode = 'paystack' then 'paystack' else 'test' end, 'pending')
  on conflict (reference) do update set amount = public.payments.amount + excluded.amount
   where public.payments.user_id = v_user
     and (public.payments.status = 'pending' or (public.payments.provider = 'test' and public.payments.status = 'paid'));
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'This checkout reference cannot be used. Please refresh and try again.';
  end if;

  loop
    v_ref := 'ORD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.orders o where o.reference = v_ref);
  end loop;

  insert into public.orders (reference, buyer_id, store_id, checkout_ref, total, status, shipping_address, payment_method, phone, shipping_fee, delivery_zone, discount_amount, commission_bps, commission_amount)
  values (v_ref, v_user, p_store_id, v_checkout, v_total::integer, 'pending_payment', trim(p_address), p_payment_method, trim(p_phone), v_shipping, v_zone_name, v_discount::integer, v_bps, v_commission)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, variant_id, variant_name, quantity, unit_price, title, image_url, commission_bps)
  select v_order_id,
         (l->>'product_id')::uuid,
         nullif(l->>'variant_id', '')::uuid,
         l->>'variant_name',
         (l->>'quantity')::integer,
         (l->>'unit_price')::integer,
         l->>'title',
         l->>'image_url',
         v_bps
    from jsonb_array_elements(v_lines) l;

  insert into public.order_events (order_id, status, note, actor_id) values (v_order_id, 'pending_payment', 'Order placed', v_user);

  if v_discount_id is not null then
    update public.discounts set uses_count = uses_count + 1 where id = v_discount_id;
    insert into public.discount_redemptions (discount_id, order_id, user_id) values (v_discount_id, v_order_id, v_user);
  end if;

  /* Test mode: no real money moves, so the order is paid straight away. */
  if v_mode <> 'paystack' then
    perform public._set_order_status(v_order_id, 'paid', 'Payment received (test mode)', v_user);
    update public.payments set status = 'paid', paid_at = now() where reference = v_checkout;
  end if;

  return jsonb_build_object(
    'order_id', v_order_id,
    'reference', v_ref,
    'checkout_ref', v_checkout,
    'mode', v_mode,
    'subtotal', v_subtotal,
    'shipping', v_shipping,
    'discount', v_discount,
    'total', v_total
  );
end;
$$;
revoke all on function public.place_order(uuid, jsonb, uuid, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, uuid, text, text, text, text, text) to authenticated;
