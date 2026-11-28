/* Patch 48. Invite friends: a referral link for every person, and who joined through it. */

create table if not exists public.referrals (
  referred_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (referred_id <> referrer_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;
drop policy if exists "referrals read own" on public.referrals;
create policy "referrals read own" on public.referrals for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid() or public.is_admin());

/* A new person claims the link they arrived with. It counts once, only for a new account (made in the last 7 days), never for yourself. */
create or replace function public.claim_referral(p_username text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid(); v_referrer uuid; v_my_name text;
begin
  if v_me is null or p_username is null then return false; end if;
  if exists (select 1 from public.referrals where referred_id = v_me) then return false; end if;
  if not exists (select 1 from auth.users u where u.id = v_me and u.created_at > now() - interval '7 days') then return false; end if;
  select id into v_referrer from public.profiles where lower(username) = lower(left(trim(p_username), 40));
  if v_referrer is null or v_referrer = v_me then return false; end if;
  insert into public.referrals (referred_id, referrer_id) values (v_me, v_referrer) on conflict do nothing;
  if not found then return false; end if;
  select username into v_my_name from public.profiles where id = v_me;
  perform public._notify(v_referrer, 'system', coalesce('@' || v_my_name, 'A friend') || ' joined Parrel with your invite link.', '/settings/invite', null, 'system');
  return true;
end;
$$;
revoke all on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

/* The people who joined through my link */
create or replace function public.my_referrals()
returns table (username text, display_name text, joined timestamptz)
language sql stable security definer set search_path = public as $$
  select p.username::text, p.display_name::text, r.created_at
    from public.referrals r join public.profiles p on p.id = r.referred_id
   where r.referrer_id = auth.uid()
   order by r.created_at desc limit 100;
$$;
revoke all on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

/* For the admin console: who brings the most people */
create or replace function public.admin_top_referrers(p_limit integer default 10)
returns table (username text, joined bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return query
  select p.username::text, count(*)::bigint
    from public.referrals r join public.profiles p on p.id = r.referrer_id
   group by p.username order by 2 desc, 1 limit greatest(1, least(coalesce(p_limit, 10), 50));
end;
$$;
revoke all on function public.admin_top_referrers(integer) from public, anon;
grant execute on function public.admin_top_referrers(integer) to authenticated;
