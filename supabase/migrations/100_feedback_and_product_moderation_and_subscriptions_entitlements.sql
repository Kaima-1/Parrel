/* Patch 36. In app help and feedback (guide 5.16, 5.22) and admin product moderation (guide 4.24). */

/* Part 1: feedback table. People write to Parrel, never to each other. */
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'feedback' check (kind in ('help', 'feedback', 'bug')),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'new' check (status in ('new', 'read', 'resolved')),
  admin_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;

drop policy if exists "feedback insert own" on public.feedback;
drop policy if exists "feedback read own" on public.feedback;
create policy "feedback insert own" on public.feedback for insert to authenticated with check (user_id = auth.uid() and status = 'new' and admin_reply is null);
create policy "feedback read own" on public.feedback for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke update, delete on public.feedback from anon, authenticated;

/* Part 2: at most 5 messages an hour per person, to stop spam */
create or replace function public.limit_feedback_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You have sent a lot of messages. Please try again in a while.';
  end if;
  return new;
end;
$$;
drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback for each row execute function public.limit_feedback_rate();

/* Part 3: admin answers feedback */
create or replace function public.admin_update_feedback(p_id uuid, p_status text, p_reply text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status not in ('new', 'read', 'resolved') then raise exception 'Unknown status.'; end if;
  update public.feedback
     set status = p_status,
         admin_reply = coalesce(nullif(trim(p_reply), ''), admin_reply),
         replied_at = case when nullif(trim(p_reply), '') is not null then now() else replied_at end
   where id = p_id;
  perform public._audit('feedback_' || p_status, 'feedback', p_id::text, jsonb_build_object('replied', nullif(trim(p_reply), '') is not null));
end;
$$;
revoke all on function public.admin_update_feedback(uuid, text, text) from public, anon;
grant execute on function public.admin_update_feedback(uuid, text, text) to authenticated;

/* Part 4: admin product moderation. A product an admin hides stays hidden until an admin restores it. */
alter table public.products add column if not exists admin_hidden boolean not null default false;
alter table public.products add column if not exists admin_hidden_note text;

drop policy if exists "products admin read" on public.products;
create policy "products admin read" on public.products for select to authenticated using (public.is_admin());

create or replace function public.protect_admin_hidden()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_admin() then new.admin_hidden := false; new.admin_hidden_note := null; end if;
    return new;
  end if;
  if not public.is_admin() then
    new.admin_hidden := old.admin_hidden;
    new.admin_hidden_note := old.admin_hidden_note;
    if old.admin_hidden and new.published then
      raise exception 'This product was hidden by Parrel and cannot be published. Contact support from Settings, Help and feedback.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists products_protect_admin_hidden on public.products;
create trigger products_protect_admin_hidden before insert or update on public.products for each row execute function public.protect_admin_hidden();

create or replace function public.admin_set_product_hidden(p_product uuid, p_hidden boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.products
     set admin_hidden = p_hidden,
         admin_hidden_note = case when p_hidden then nullif(trim(p_note), '') else null end,
         published = case when p_hidden then false else published end
   where id = p_product;
  perform public._audit(case when p_hidden then 'product_hidden' else 'product_restored' end, 'product', p_product::text, jsonb_build_object('note', p_note));
end;
$$;
revoke all on function public.admin_set_product_hidden(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_product_hidden(uuid, boolean, text) to authenticated;

/* Patch 36. Subscriptions and plan limits (development guide 4.15 to 4.22).
   Before this patch the pricing page gave anyone a paid plan by writing to user_subscriptions from the browser.
   Now only the server can change a subscription, limits live in data, and the database enforces them. */

/* Part 1: plans and plan_features. Limits are rows, not code. A missing row for a paid plan falls back to the Free plan value. */
do $$
declare v_type text;
begin
  if to_regclass('public.plans') is null then
    create table public.plans (
      id uuid primary key default gen_random_uuid(),
      name text not null unique,
      price integer not null default 0,
      features jsonb not null default '[]'::jsonb
    );
  end if;
  select format_type(a.atttypid, a.atttypmod) into v_type
    from pg_attribute a where a.attrelid = 'public.plans'::regclass and a.attname = 'id' and not a.attisdropped;
  execute format('create table if not exists public.plan_features (
    plan_id %s not null references public.plans(id) on delete cascade,
    feature_key text not null,
    limit_value integer,
    primary key (plan_id, feature_key)
  )', v_type);
end $$;

alter table public.plans add column if not exists paystack_plan_code text;
alter table public.plan_features enable row level security;

/* limit_value null means unlimited */
insert into public.plan_features (plan_id, feature_key, limit_value)
select p.id, v.k, v.val from public.plans p
join (values
  ('free', 'max_products', 20), ('free', 'max_images_per_product', 5),
  ('plus', 'max_products', 300), ('plus', 'max_images_per_product', 10),
  ('premium', 'max_products', null), ('premium', 'max_images_per_product', 10)
) as v(plan_name, k, val) on lower(p.name) = v.plan_name
on conflict (plan_id, feature_key) do nothing;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in ('plans', 'plan_features', 'user_subscriptions') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.plans enable row level security;
create policy "plans readable" on public.plans for select using (true);
create policy "plans admin write" on public.plans for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "plan_features readable" on public.plan_features for select using (true);
create policy "plan_features admin write" on public.plan_features for all to authenticated using (public.is_admin()) with check (public.is_admin());

/* Part 2: user_subscriptions. Readable by its owner, written only by server functions. */
alter table public.user_subscriptions add column if not exists current_period_end timestamptz;
alter table public.user_subscriptions add column if not exists cancel_at_period_end boolean not null default false;
alter table public.user_subscriptions add column if not exists paystack_subscription_code text;
alter table public.user_subscriptions add column if not exists paystack_email_token text;
alter table public.user_subscriptions drop constraint if exists user_subscriptions_status_check;

alter table public.user_subscriptions enable row level security;
create policy "subscriptions read own" on public.user_subscriptions for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.user_subscriptions from anon, authenticated;

/* Part 3: billing history */
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_name text not null,
  plan_id text,
  reference text not null unique,
  amount integer not null,
  status text not null default 'pending',
  provider_id text,
  paid_at timestamptz,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists subscription_payments_user_idx on public.subscription_payments (user_id, created_at desc);
alter table public.subscription_payments enable row level security;
create policy "subscription payments read own" on public.subscription_payments for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.subscription_payments from anon, authenticated;

/* Part 4: the entitlement module. One place that answers what plan a person is on and what it allows. */
create or replace function public.effective_plan_name(p_user uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_name text;
begin
  select p.name into v_name
    from public.user_subscriptions s join public.plans p on p.id = s.plan_id
   where s.user_id = p_user
     and (s.current_period_end > now() or (s.current_period_end is null and s.status = 'active'))
   limit 1;
  return coalesce(v_name, 'Free');
end;
$$;

create or replace function public.entitlement(p_user uuid, p_key text)
returns integer language plpgsql stable security definer set search_path = public as $$
declare v_plan text; v_val integer;
begin
  v_plan := public.effective_plan_name(p_user);
  select f.limit_value into v_val from public.plan_features f join public.plans p on p.id = f.plan_id
   where lower(p.name) = lower(v_plan) and f.feature_key = p_key;
  if found then return v_val; end if;
  select f.limit_value into v_val from public.plan_features f join public.plans p on p.id = f.plan_id
   where lower(p.name) = 'free' and f.feature_key = p_key;
  if found then return v_val; end if;
  return 0;
end;
$$;
revoke all on function public.effective_plan_name(uuid) from public, anon, authenticated;
revoke all on function public.entitlement(uuid, text) from public, anon, authenticated;
grant execute on function public.effective_plan_name(uuid), public.entitlement(uuid, text) to service_role;

/* Part 5: enforcement on products. Covers the product form, CSV import, duplicate and post tagging at once.
   Downgrade rule: products over the new limit are kept, but the owner can only unpublish them until they upgrade or delete others. */
create or replace function public.enforce_product_plan_limits()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_limit integer; v_images integer; v_count integer; v_rank integer;
begin
  select owner_id into v_owner from public.stores where id = new.store_id;
  if v_owner is null then return new; end if;

  v_limit := public.entitlement(v_owner, 'max_products');
  v_images := public.entitlement(v_owner, 'max_images_per_product');

  if tg_op = 'INSERT' and v_limit is not null then
    select count(*) into v_count from public.products where store_id = new.store_id;
    if v_count >= v_limit then
      raise exception 'Your plan allows % products. Upgrade your plan to add more.', v_limit;
    end if;
  end if;

  if v_images is not null and coalesce(cardinality(new.image_urls), 0) > v_images then
    raise exception 'Your plan allows % images per product. Upgrade your plan to add more.', v_images;
  end if;

  if tg_op = 'UPDATE' and v_limit is not null and auth.uid() = v_owner then
    select count(*) into v_count from public.products where store_id = new.store_id;
    if v_count > v_limit then
      select x.rn into v_rank from (
        select id, row_number() over (order by created_at, id) as rn from public.products where store_id = new.store_id
      ) x where x.id = new.id;
      if v_rank > v_limit and (
        (to_jsonb(new) - 'updated_at' - 'published' - 'stock') is distinct from (to_jsonb(old) - 'updated_at' - 'published' - 'stock')
        or (new.published and not old.published)
      ) then
        raise exception 'This product is locked because your store is over its plan limit of % products. Upgrade or delete other products to edit it.', v_limit;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists products_plan_limits on public.products;
create trigger products_plan_limits before insert or update on public.products
  for each row execute function public.enforce_product_plan_limits();

/* Part 6: what the plan page shows */
create or replace function public.my_plan_usage()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_name text; v_price integer; v_sub record; v_products integer;
begin
  if v_user is null then raise exception 'Please sign in.'; end if;
  v_name := public.effective_plan_name(v_user);
  select price into v_price from public.plans where lower(name) = lower(v_name);
  select * into v_sub from public.user_subscriptions where user_id = v_user;
  select count(*) into v_products from public.products p join public.stores s on s.id = p.store_id where s.owner_id = v_user;
  return jsonb_build_object(
    'plan', v_name,
    'price', coalesce(v_price, 0),
    'status', v_sub.status,
    'period_end', v_sub.current_period_end,
    'cancel_at_period_end', coalesce(v_sub.cancel_at_period_end, false),
    'can_cancel', v_sub.paystack_subscription_code is not null and coalesce(v_sub.cancel_at_period_end, false) = false,
    'limits', jsonb_build_object(
      'max_products', public.entitlement(v_user, 'max_products'),
      'max_images_per_product', public.entitlement(v_user, 'max_images_per_product')
    ),
    'products', v_products
  );
end;
$$;
revoke all on function public.my_plan_usage() from public, anon;
grant execute on function public.my_plan_usage() to authenticated;

/* Part 7: webhook functions. Service role only, so nobody can grant themselves a plan. */
create or replace function public.record_subscription_charge(p_ref text, p_amount integer, p_provider_id text, p_plan_code text, p_email text, p_raw jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pay public.subscription_payments%rowtype; v_plan record; v_user uuid; v_period timestamptz;
begin
  select * into pay from public.subscription_payments where reference = p_ref for update;
  if found then
    if pay.status = 'paid' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
    select * into v_plan from public.plans where lower(name) = lower(pay.plan_name);
    if not found then return jsonb_build_object('ok', false, 'error', 'unknown_plan'); end if;
    if p_amount is distinct from v_plan.price then
      update public.subscription_payments set status = 'amount_mismatch', raw = p_raw where id = pay.id;
      return jsonb_build_object('ok', false, 'error', 'amount_mismatch', 'expected', v_plan.price, 'received', p_amount);
    end if;
    update public.subscription_payments set status = 'paid', paid_at = now(), provider_id = p_provider_id, raw = p_raw where id = pay.id;
    v_user := pay.user_id;
  else
    /* A renewal that Paystack charged by itself has no reference of ours */
    select * into v_plan from public.plans where p_plan_code is not null and paystack_plan_code = p_plan_code;
    if not found then return jsonb_build_object('ok', false, 'error', 'unknown_plan'); end if;
    select id into v_user from auth.users where lower(email) = lower(p_email) limit 1;
    if v_user is null then return jsonb_build_object('ok', false, 'error', 'unknown_user'); end if;
    if p_amount is distinct from v_plan.price then return jsonb_build_object('ok', false, 'error', 'amount_mismatch', 'expected', v_plan.price, 'received', p_amount); end if;
    insert into public.subscription_payments (user_id, plan_name, plan_id, reference, amount, status, provider_id, paid_at, raw)
    values (v_user, v_plan.name, v_plan.id::text, p_ref, p_amount, 'paid', p_provider_id, now(), p_raw)
    on conflict (reference) do nothing;
    if not found then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  end if;

  v_period := now() + interval '1 month' + interval '2 days';
  insert into public.user_subscriptions (user_id, plan_id, status, current_period_end, cancel_at_period_end, updated_at)
  values (v_user, v_plan.id, 'active', v_period, false, now())
  on conflict (user_id) do update
    set plan_id = excluded.plan_id, status = 'active', current_period_end = excluded.current_period_end,
        cancel_at_period_end = false, updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.save_subscription_code(p_email text, p_plan_code text, p_code text, p_token text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_plan record;
begin
  select id into v_user from auth.users where lower(email) = lower(p_email) limit 1;
  select * into v_plan from public.plans where p_plan_code is not null and paystack_plan_code = p_plan_code;
  if v_user is null or v_plan.id is null then return; end if;
  /* This event can arrive before the charge event, so the row is created if needed and the charge fills in the period */
  insert into public.user_subscriptions (user_id, plan_id, status, paystack_subscription_code, paystack_email_token, updated_at)
  values (v_user, v_plan.id, 'active', p_code, p_token, now())
  on conflict (user_id) do update
    set paystack_subscription_code = excluded.paystack_subscription_code, paystack_email_token = excluded.paystack_email_token, updated_at = now();
end;
$$;

create or replace function public.end_subscription(p_code text, p_mode text)
returns void language sql security definer set search_path = public as $$
  update public.user_subscriptions
     set cancel_at_period_end = case when p_mode in ('disable', 'not_renew') then true else cancel_at_period_end end,
         status = case when p_mode = 'failed' then 'past_due' when p_mode = 'disable' then 'cancelled' else status end,
         updated_at = now()
   where paystack_subscription_code = p_code;
$$;

revoke all on function public.record_subscription_charge(text, integer, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.save_subscription_code(text, text, text, text) from public, anon, authenticated;
revoke all on function public.end_subscription(text, text) from public, anon, authenticated;
grant execute on function public.record_subscription_charge(text, integer, text, text, text, jsonb) to service_role;
grant execute on function public.save_subscription_code(text, text, text, text) to service_role;
grant execute on function public.end_subscription(text, text) to service_role;
