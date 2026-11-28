/* Patch 43. Order emails (development guide 3.34, 2.31) and the 7 or 30 day sales view (guide 2.45). */

/* Part 1: remember which notifications were already emailed. Everything that exists today counts as done,
   so switching emails on never sends old news. */
alter table public.notifications add column if not exists emailed_at timestamptz;
update public.notifications set emailed_at = now() where emailed_at is null;

/* Part 2: the server asks for the next batch of emails to send. Each notification is handed out once.
   It respects the person's Order emails switch in settings, and only covers orders, disputes, payouts and messages from Parrel. */
create or replace function public.claim_email_batch(p_limit integer default 20)
returns table (id text, email text, kind text, message text, link text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select n.id from public.notifications n
      left join public.notification_settings s on s.user_id = n.user_id
     where n.emailed_at is null
       and n.type in ('order', 'dispute', 'payout', 'system')
       and n.message is not null
       and n.created_at > now() - interval '1 day'
       and coalesce(s.email_orders, true)
     order by n.created_at
     limit greatest(1, least(coalesce(p_limit, 20), 50))
     for update of n skip locked
  ), marked as (
    update public.notifications n set emailed_at = now() from picked where n.id = picked.id
    returning n.id, n.user_id, n.type, n.message, n.link
  )
  select m.id::text, u.email::text, m.type::text, m.message::text, m.link::text
    from marked m join auth.users u on u.id = m.user_id
   where u.email is not null;
end;
$$;

/* If sending fails, the server puts the notifications back so the next run tries again */
create or replace function public.release_email_claims(p_ids text[])
returns void language sql security definer set search_path = public as $$
  update public.notifications set emailed_at = null where id::text = any (p_ids);
$$;

revoke all on function public.claim_email_batch(integer) from public, anon, authenticated;
revoke all on function public.release_email_claims(text[]) from public, anon, authenticated;
grant execute on function public.claim_email_batch(integer) to service_role;
grant execute on function public.release_email_claims(text[]) to service_role;

/* Part 3: sales per day for the signed in seller's store, for the last 7 or 30 days. Orders that were never paid or were cancelled are left out. */
create or replace function public.seller_sales_range(p_days integer default 7)
returns table (day date, orders bigint, revenue bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_store uuid; v_days integer := case when p_days >= 30 then 30 else 7 end;
begin
  select s.id into v_store from public.stores s where s.owner_id = auth.uid() limit 1;
  if v_store is null then return; end if;
  return query
  select d::date, count(o.id), coalesce(sum(o.total), 0)::bigint
    from generate_series(current_date - (v_days - 1), current_date, interval '1 day') d
    left join public.orders o
      on o.store_id = v_store
     and o.created_at >= d::date and o.created_at < d::date + 1
     and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')
   group by d
   order by d;
end;
$$;
revoke all on function public.seller_sales_range(integer) from public, anon;
grant execute on function public.seller_sales_range(integer) to authenticated, service_role;
