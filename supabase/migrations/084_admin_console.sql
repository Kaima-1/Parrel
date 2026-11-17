/* 084_admin_console.sql
   Patch 17, part 6 of 7. Admin console support: audit log, feature flags, store verification with a private ID bucket,
   and admin actions that always write to the audit log. Run after 083. Safe to run more than once.
   To make yourself an admin, run 085_make_me_admin.sql afterwards. */

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid,
  action text not null,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
alter table public.audit_log enable row level security;
drop policy if exists "audit admin read" on public.audit_log;
create policy "audit admin read" on public.audit_log for select to authenticated using (public.is_admin());

create or replace function public._audit(p_action text, p_type text, p_target text, p_details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_log (admin_id, action, target_type, target_id, details) values (auth.uid(), p_action, p_type, p_target, p_details);
$$;
revoke all on function public._audit(text, text, text, jsonb) from public, anon, authenticated;

create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  updated_at timestamptz not null default now()
);
alter table public.feature_flags enable row level security;
drop policy if exists "flags readable" on public.feature_flags;
create policy "flags readable" on public.feature_flags for select using (true);
insert into public.feature_flags (key, enabled, description) values
  ('ai_try_on', false, 'AI image try-on (Phase 6)'),
  ('store_import', true, 'CSV and Shopify store import'),
  ('promotions', true, 'Promoted posts and products')
on conflict (key) do nothing;

/* Store verification: the seller uploads an ID to a private bucket and an admin approves it */
alter table public.stores add column if not exists verification_status text not null default 'none' check (verification_status in ('none', 'pending', 'approved', 'rejected'));
alter table public.stores add column if not exists verification_doc text;
alter table public.stores add column if not exists verification_note text;
alter table public.stores add column if not exists verified_at timestamptz;

create or replace function public.protect_store_verification()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.verification_status is distinct from old.verification_status and not (old.verification_status in ('none', 'rejected') and new.verification_status = 'pending') then
      new.verification_status := old.verification_status;
    end if;
    new.verified_at := old.verified_at;
    new.verification_note := old.verification_note;
  end if;
  return new;
end;
$$;
drop trigger if exists stores_protect_verification on public.stores;
create trigger stores_protect_verification before update on public.stores for each row execute function public.protect_store_verification();

insert into storage.buckets (id, name, public) values ('verification', 'verification', false) on conflict (id) do nothing;
drop policy if exists "verification upload own" on storage.objects;
create policy "verification upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "verification read own or admin" on storage.objects;
create policy "verification read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'verification' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create or replace function public.admin_review_store(p_store uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.stores set
    verification_status = case when p_approve then 'approved' else 'rejected' end,
    verification_note = nullif(trim(coalesce(p_note, '')), ''),
    verified_at = case when p_approve then now() else null end
  where id = p_store returning owner_id into v_owner;
  perform public._audit(case when p_approve then 'store_verified' else 'store_rejected' end, 'store', p_store::text, jsonb_build_object('note', p_note));
  perform public._notify(v_owner, 'system', case when p_approve then 'Your store is now verified.' else 'Your store verification was not approved. ' || coalesce(p_note, '') end, '/dashboard/payouts', null, 'system');
end;
$$;
revoke all on function public.admin_review_store(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_store(uuid, boolean, text) to authenticated;

/* Account actions: warn, suspend 7 days, ban, restore */
create or replace function public.admin_set_user_status(p_user uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account.'; end if;
  if p_action = 'suspend' then
    update public.profiles set suspended_until = now() + interval '7 days' where id = p_user;
    perform public._notify(p_user, 'system', 'Your account is suspended for 7 days. ' || coalesce(p_note, ''), '/guidelines', null, 'system');
  elsif p_action = 'ban' then
    update public.profiles set banned = true where id = p_user;
  elsif p_action = 'restore' then
    update public.profiles set banned = false, suspended_until = null where id = p_user;
  elsif p_action = 'warn' then
    perform public._notify(p_user, 'system', 'Warning from the Parrel team: ' || coalesce(p_note, 'please follow the community guidelines.'), '/guidelines', null, 'system');
  else
    raise exception 'Unknown action.';
  end if;
  perform public._audit('user_' || p_action, 'user', p_user::text, jsonb_build_object('note', p_note));
end;
$$;
revoke all on function public.admin_set_user_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_user_status(uuid, text, text) to authenticated;

/* Reports: dismiss, or remove the content and close the report */
create or replace function public.admin_resolve_report(p_kind text, p_report uuid, p_remove boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_target uuid;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_kind = 'post' then
    select post_id into v_target from public.post_reports where id = p_report;
    if p_remove and v_target is not null then delete from public.posts where id = v_target; end if;
    update public.post_reports set status = case when p_remove then 'removed' else 'dismissed' end, resolved_at = now(), resolved_by = auth.uid(), note = p_note where id = p_report;
  elsif p_kind = 'comment' then
    select comment_id into v_target from public.comment_reports where id = p_report;
    if p_remove and v_target is not null then delete from public.comments where id = v_target; end if;
    update public.comment_reports set status = case when p_remove then 'removed' else 'dismissed' end, resolved_at = now(), resolved_by = auth.uid(), note = p_note where id = p_report;
  elsif p_kind = 'product' then
    select product_id into v_target from public.product_reports where id = p_report;
    if p_remove and v_target is not null then update public.products set published = false where id = v_target; end if;
    update public.product_reports set status = case when p_remove then 'removed' else 'dismissed' end, resolved_at = now(), resolved_by = auth.uid(), note = p_note where id = p_report;
  elsif p_kind = 'user' then
    update public.user_reports set status = case when p_remove then 'actioned' else 'dismissed' end, resolved_at = now(), resolved_by = auth.uid(), note = p_note where id = p_report;
  else
    raise exception 'Unknown report type.';
  end if;
  perform public._audit('report_' || case when p_remove then 'removed' else 'dismissed' end, p_kind, p_report::text, jsonb_build_object('note', p_note, 'target', v_target));
end;
$$;
revoke all on function public.admin_resolve_report(text, uuid, boolean, text) from public, anon;
grant execute on function public.admin_resolve_report(text, uuid, boolean, text) to authenticated;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  insert into public.platform_settings (key, value, updated_at) values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public._audit('setting_changed', 'setting', p_key, jsonb_build_object('value', p_value));
end;
$$;
revoke all on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;

create or replace function public.admin_set_flag(p_key text, p_enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.feature_flags set enabled = p_enabled, updated_at = now() where key = p_key;
  perform public._audit('flag_changed', 'flag', p_key, jsonb_build_object('enabled', p_enabled));
end;
$$;
revoke all on function public.admin_set_flag(text, boolean) from public, anon;
grant execute on function public.admin_set_flag(text, boolean) to authenticated;

/* Mark a pending refund as sent (used when it was refunded by hand or from the Paystack dashboard) */
create or replace function public.admin_complete_refund(p_order uuid, p_provider_ref text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found.'; end if;
  if o.status = 'refunded' then return; end if;
  update public.refunds set provider_ref = p_provider_ref where order_id = p_order;
  /* An order cancelled after payment keeps the status cancelled but the money still goes back, so it gets its own ledger row */
  if o.status = 'cancelled' then
    update public.refunds set status = 'processed', processed_at = now() where order_id = p_order;
    insert into public.ledger_entries (order_id, store_id, entry_type, account, amount, note)
    values (p_order, o.store_id, 'refund', 'platform', -o.total, 'Refund for cancelled order ' || o.reference) on conflict do nothing;
    perform public._notify(o.buyer_id, 'order', 'Your refund for order #' || o.reference || ' was sent.', '/orders/' || p_order, p_order);
  else
    perform public._set_order_status(p_order, 'refunded', 'Refund completed', auth.uid());
  end if;
  perform public._audit('refund_completed', 'order', p_order::text, jsonb_build_object('provider_ref', p_provider_ref));
end;
$$;
revoke all on function public.admin_complete_refund(uuid, text) from public, anon;
grant execute on function public.admin_complete_refund(uuid, text) to authenticated;

/* Numbers for the admin overview */
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'stores', (select count(*) from public.stores),
    'products', (select count(*) from public.products where published = true),
    'orders', (select count(*) from public.orders),
    'paid_orders_30d', (select count(*) from public.orders where created_at > now() - interval '30 days' and status not in ('pending_payment', 'cancelled')),
    'gmv_30d', (select coalesce(sum(total), 0) from public.orders where created_at > now() - interval '30 days' and status not in ('pending_payment', 'cancelled', 'refunded')),
    'commission_earned', (select coalesce(sum(amount), 0) from public.ledger_entries where entry_type in ('commission', 'commission_reversal')),
    'open_disputes', (select count(*) from public.disputes where status in ('open', 'seller_responded')),
    'pending_refunds', (select count(*) from public.refunds where status = 'pending'),
    'pending_verifications', (select count(*) from public.stores where verification_status = 'pending'),
    'queued_payouts', (select count(*) from public.payouts where status in ('queued', 'processing')),
    'unpaid_balance', (select coalesce(sum(amount), 0) from public.ledger_entries where account = 'seller'),
    'cash_in', (select coalesce(sum(amount), 0) from public.ledger_entries where entry_type = 'payment_received'),
    'cash_out_refunds', (select coalesce(-sum(amount), 0) from public.ledger_entries where entry_type = 'refund'),
    'cash_out_payouts', (select coalesce(-sum(amount), 0) from public.ledger_entries where entry_type in ('payout', 'payout_reversal'))
  ) into v;
  return v;
end;
$$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

/* Admins can read the report tables */
do $$
declare t text;
begin
  foreach t in array array['post_reports', 'comment_reports', 'product_reports'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists %I on public.%I', t || '_admin_read', t);
      execute format('create policy %I on public.%I for select to authenticated using (public.is_admin())', t || '_admin_read', t);
    end if;
  end loop;
end;
$$;
