/* Simple analytics: who looked at a profile, a store or a product. One count per person per day, never your own visits.
   Only the owner can read the totals, through the functions below. Safe to run more than once. Run after 126. */

create table if not exists public.view_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('profile', 'store', 'product')),
  target_id uuid not null,
  owner_id uuid not null,
  viewer_key text not null,
  day date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now()
);
create unique index if not exists view_events_once on public.view_events (kind, target_id, viewer_key, day);
create index if not exists view_events_owner_day on public.view_events (owner_id, day);
alter table public.view_events enable row level security;
/* No policies on purpose: nobody reads or writes the table directly. */

create or replace function public.track_view(p_kind text, p_target uuid, p_key text)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_viewer text;
begin
  if p_kind not in ('profile', 'store', 'product') or p_target is null then return; end if;
  v_viewer := coalesce(auth.uid()::text, left(coalesce(p_key, ''), 40));
  if v_viewer = '' then return; end if;
  if p_kind = 'profile' then
    v_owner := p_target;
  elsif p_kind = 'store' then
    select owner_id into v_owner from public.stores where id = p_target;
  else
    select s.owner_id into v_owner from public.products pr join public.stores s on s.id = pr.store_id where pr.id = p_target;
  end if;
  if v_owner is null or v_owner = auth.uid() then return; end if;
  insert into public.view_events (kind, target_id, owner_id, viewer_key) values (p_kind, p_target, v_owner, v_viewer) on conflict do nothing;
  /* Housekeeping: now and then, drop anything older than four months */
  if random() < 0.01 then delete from public.view_events where day < ((now() at time zone 'utc')::date - 120); end if;
end;
$$;

/* Daily counts for the signed-in owner: profile visits, store visits, product views */
create or replace function public.my_view_stats(p_days integer default 30)
returns table (day date, kind text, n bigint)
language sql stable security definer set search_path = public as $$
  select e.day, e.kind, count(*)::bigint
  from public.view_events e
  where e.owner_id = auth.uid() and e.day >= ((now() at time zone 'utc')::date - least(greatest(coalesce(p_days, 30), 1), 120))
  group by e.day, e.kind
  order by e.day;
$$;

/* Most viewed products of the signed-in owner */
create or replace function public.my_top_viewed_products(p_days integer default 30)
returns table (product_id uuid, n bigint)
language sql stable security definer set search_path = public as $$
  select e.target_id, count(*)::bigint
  from public.view_events e
  where e.owner_id = auth.uid() and e.kind = 'product' and e.day >= ((now() at time zone 'utc')::date - least(greatest(coalesce(p_days, 30), 1), 120))
  group by e.target_id
  order by 2 desc
  limit 5;
$$;

revoke all on function public.track_view(text, uuid, text) from public;
revoke all on function public.my_view_stats(integer) from public, anon;
revoke all on function public.my_top_viewed_products(integer) from public, anon;
grant execute on function public.track_view(text, uuid, text) to anon, authenticated;
grant execute on function public.my_view_stats(integer) to authenticated;
grant execute on function public.my_top_viewed_products(integer) to authenticated;
