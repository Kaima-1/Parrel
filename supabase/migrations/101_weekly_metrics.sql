/* Patch 37. Weekly beta numbers for the admin console (development guide 5.23):
   sign ups, stores opened, products listed, orders, repeat buyers, posts, messages and the day 7 return rate. */

create or replace function public.admin_weekly_metrics(p_weeks integer default 8)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb; v_weeks integer := greatest(1, least(coalesce(p_weeks, 8), 26));
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;

  with wk as (
    select generate_series(date_trunc('week', now()) - ((v_weeks - 1) * interval '1 week'), date_trunc('week', now()), interval '1 week') as start
  ), paid as (
    select buyer_id, created_at from public.orders where status not in ('pending_payment', 'cancelled')
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'week', w.start::date,
    'signups', (select count(*) from public.profiles p where p.created_at >= w.start and p.created_at < w.start + interval '1 week'),
    'stores', (select count(*) from public.stores s where s.created_at >= w.start and s.created_at < w.start + interval '1 week'),
    'products', (select count(*) from public.products x where x.created_at >= w.start and x.created_at < w.start + interval '1 week'),
    'orders', (select count(*) from paid o where o.created_at >= w.start and o.created_at < w.start + interval '1 week'),
    'repeat_buyers', (select count(distinct o.buyer_id) from paid o
                       where o.created_at >= w.start and o.created_at < w.start + interval '1 week'
                         and exists (select 1 from paid e where e.buyer_id = o.buyer_id and e.created_at < o.created_at)),
    'posts', (select count(*) from public.posts q where q.created_at >= w.start and q.created_at < w.start + interval '1 week'),
    'messages', (select count(*) from public.messages m where m.created_at >= w.start and m.created_at < w.start + interval '1 week'),
    /* Day 7 return: of the people who joined that week (and joined at least 7 days ago), how many did something again 7 or more days after joining */
    'cohort', (select count(*) from public.profiles p where p.created_at >= w.start and p.created_at < w.start + interval '1 week' and p.created_at <= now() - interval '7 days'),
    'returned', (select count(*) from public.profiles p
                  where p.created_at >= w.start and p.created_at < w.start + interval '1 week' and p.created_at <= now() - interval '7 days'
                    and (exists (select 1 from public.posts a where a.user_id = p.id and a.created_at >= p.created_at + interval '7 days')
                      or exists (select 1 from public.comments c where c.user_id = p.id and c.created_at >= p.created_at + interval '7 days')
                      or exists (select 1 from public.messages g where g.sender_id = p.id and g.created_at >= p.created_at + interval '7 days')
                      or exists (select 1 from public.orders r where r.buyer_id = p.id and r.created_at >= p.created_at + interval '7 days')))
  ) order by w.start), '[]'::jsonb) into v from wk w;

  return v;
end;
$$;
revoke all on function public.admin_weekly_metrics(integer) from public, anon;
grant execute on function public.admin_weekly_metrics(integer) to authenticated;
