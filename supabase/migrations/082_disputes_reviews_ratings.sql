/* 082_disputes_reviews_ratings.sql
   Patch 17, part 4 of 7. Disputes (buyer opens, seller responds, admin decides), reviews only from buyers who received the item,
   and the average rating kept up to date by a trigger. Run after 081. Safe to run more than once. */

/* Part 1: disputes */
create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  opened_by uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text,
  photos text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'seller_responded', 'resolved_refund', 'resolved_release')),
  seller_response text,
  seller_photos text[] not null default '{}',
  decision_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists disputes_one_open_per_order on public.disputes (order_id) where status in ('open', 'seller_responded');
create index if not exists disputes_status_idx on public.disputes (status, created_at desc);
alter table public.disputes enable row level security;
drop policy if exists "disputes read involved" on public.disputes;
create policy "disputes read involved" on public.disputes for select to authenticated using (
  opened_by = auth.uid()
  or public.is_admin()
  or exists (select 1 from public.orders o join public.stores s on s.id = o.store_id where o.id = disputes.order_id and s.owner_id = auth.uid())
);

create or replace function public.open_dispute(p_order_id uuid, p_reason text, p_details text, p_photos text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  v_days integer := (public._setting('dispute_window_days', '7'::jsonb))::text::integer;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.buyer_id <> auth.uid() then raise exception 'You can only open a dispute on your own order.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Choose or write a reason.'; end if;
  if o.status in ('shipped', 'delivered') then
    null;
  elsif o.status = 'completed' and o.completed_at > now() - make_interval(days => v_days) then
    null;
  else
    raise exception 'A dispute can only be opened after the order is shipped and within % days of completion.', v_days;
  end if;
  insert into public.disputes (order_id, opened_by, reason, details, photos)
  values (p_order_id, auth.uid(), trim(p_reason), nullif(trim(coalesce(p_details, '')), ''), coalesce(p_photos, '{}'))
  returning id into v_id;
  perform public._set_order_status(p_order_id, 'refund_requested', 'Dispute opened: ' || trim(p_reason), auth.uid());
  return jsonb_build_object('ok', true, 'dispute_id', v_id);
end;
$$;
revoke all on function public.open_dispute(uuid, text, text, text[]) from public, anon;
grant execute on function public.open_dispute(uuid, text, text, text[]) to authenticated;

create or replace function public.respond_dispute(p_dispute_id uuid, p_response text, p_photos text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare d public.disputes%rowtype; v_buyer uuid; v_ref text;
begin
  select * into d from public.disputes where id = p_dispute_id for update;
  if not found then raise exception 'Dispute not found.'; end if;
  if not exists (select 1 from public.orders o join public.stores s on s.id = o.store_id where o.id = d.order_id and s.owner_id = auth.uid()) then
    raise exception 'Only the seller can respond.';
  end if;
  if d.status not in ('open', 'seller_responded') then raise exception 'This dispute is already decided.'; end if;
  if length(trim(coalesce(p_response, ''))) < 3 then raise exception 'Write your response.'; end if;
  update public.disputes set seller_response = trim(p_response), seller_photos = coalesce(p_photos, '{}'), status = 'seller_responded' where id = d.id;
  select buyer_id, reference into v_buyer, v_ref from public.orders where id = d.order_id;
  perform public._notify(v_buyer, 'dispute', 'The seller responded to your dispute on order #' || v_ref || '.', '/orders/' || d.order_id, d.order_id);
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.respond_dispute(uuid, text, text[]) from public, anon;
grant execute on function public.respond_dispute(uuid, text, text[]) to authenticated;

/* The seller may also refund straight away, which settles the dispute in the buyer's favour */
create or replace function public.decide_dispute(p_dispute_id uuid, p_refund boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d public.disputes%rowtype; v_seller boolean;
begin
  select * into d from public.disputes where id = p_dispute_id for update;
  if not found then raise exception 'Dispute not found.'; end if;
  v_seller := exists (select 1 from public.orders o join public.stores s on s.id = o.store_id where o.id = d.order_id and s.owner_id = auth.uid());
  if not (public.is_admin() or (v_seller and p_refund)) then raise exception 'Only an administrator can decide this dispute.'; end if;
  if d.status not in ('open', 'seller_responded') then raise exception 'This dispute is already decided.'; end if;
  update public.disputes set
    status = case when p_refund then 'resolved_refund' else 'resolved_release' end,
    decision_note = nullif(trim(coalesce(p_note, '')), ''),
    decided_by = auth.uid(),
    decided_at = now()
  where id = d.id;
  if p_refund then
    perform public._set_order_status(d.order_id, 'refunded', coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Dispute decided in the buyer''s favour'), auth.uid());
  else
    perform public._set_order_status(d.order_id, 'completed', coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Dispute decided in the seller''s favour'), auth.uid());
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.decide_dispute(uuid, boolean, text) from public, anon;
grant execute on function public.decide_dispute(uuid, boolean, text) to authenticated;

/* Part 2: reviews. Only a buyer whose order was received can review (turn this off with the review_requires_purchase setting) */
alter table public.product_reviews add column if not exists verified_purchase boolean not null default false;
alter table public.product_reviews add column if not exists order_id uuid references public.orders(id) on delete set null;

create or replace function public.can_review_product(p_product uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select
    case when (public._setting('review_requires_purchase', 'true'::jsonb))::text = 'false' then auth.uid() is not null
    else exists (
      select 1 from public.orders o join public.order_items oi on oi.order_id = o.id
       where o.buyer_id = auth.uid() and oi.product_id = p_product and o.status in ('delivered', 'completed')
    ) end;
$$;
grant execute on function public.can_review_product(uuid) to anon, authenticated;

create or replace function public.review_purchase_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  select o.id into v_order from public.orders o join public.order_items oi on oi.order_id = o.id
   where o.buyer_id = new.user_id and oi.product_id = new.product_id and o.status in ('delivered', 'completed')
   order by o.created_at desc limit 1;
  new.verified_purchase := v_order is not null;
  if tg_op = 'INSERT' then
    new.order_id := v_order;
    if v_order is null and (public._setting('review_requires_purchase', 'true'::jsonb))::text <> 'false' then
      raise exception 'Only buyers who received this product can review it.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists product_reviews_purchase_guard on public.product_reviews;
create trigger product_reviews_purchase_guard before insert or update on public.product_reviews for each row execute function public.review_purchase_guard();

/* Part 3: average rating kept up to date */
alter table public.products add column if not exists rating_avg numeric(3, 2) not null default 0;
alter table public.products add column if not exists rating_count integer not null default 0;

create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_product uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.product_reviews r where r.product_id = v_product), 0),
    rating_count = (select count(*) from public.product_reviews r where r.product_id = v_product)
  where p.id = v_product;
  return null;
end;
$$;
drop trigger if exists product_reviews_rating on public.product_reviews;
create trigger product_reviews_rating after insert or update or delete on public.product_reviews for each row execute function public.refresh_product_rating();

update public.products p set
  rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.product_reviews r where r.product_id = p.id), 0),
  rating_count = (select count(*) from public.product_reviews r where r.product_id = p.id);
