-- 132_suggested_accounts.sql
-- Suggested accounts for the profile drop down, one round trip and a random mix.
-- A friend is someone you follow who follows you back. Reasons, strongest first:
--   mutual         friends with one of your friends
--   friends_follow followed by one of your friends
--   nearby         same location as you (school, city; contact sync can feed this later)
--   popular        most followed accounts
create or replace function public.suggested_accounts(p_limit int default 12)
returns table (s_id uuid, s_username text, s_display_name text, s_avatar_url text, s_reason text, s_shared int)
language sql stable security invoker set search_path = public as $$
  with me as (select auth.uid() as uid),
  mine as (select following_id as id from follows where follower_id = (select uid from me)),
  friends as (
    select m.id from mine m
    join follows b on b.follower_id = m.id and b.following_id = (select uid from me)
    limit 60
  ),
  excluded as (
    select id from mine
    union select uid from me
    union select blocked_id from blocks where blocker_id = (select uid from me)
    union select blocker_id from blocks where blocked_id = (select uid from me)
  ),
  fof as (
    select a.following_id as id, count(distinct fr.id)::int as shared
    from friends fr
    join follows a on a.follower_id = fr.id
    join follows b on b.follower_id = a.following_id and b.following_id = fr.id
    where a.following_id not in (select id from excluded)
    group by a.following_id
  ),
  fol as (
    select a.following_id as id, count(distinct fr.id)::int as shared
    from friends fr
    join follows a on a.follower_id = fr.id
    where a.following_id not in (select id from excluded)
      and a.following_id not in (select id from fof)
    group by a.following_id
  ),
  near as (
    select p.id from profiles p
    join profiles m on m.id = (select uid from me)
    where nullif(trim(m.location), '') is not null
      and lower(trim(p.location)) = lower(trim(m.location))
      and p.id not in (select id from excluded)
    limit 30
  ),
  pop as (
    select f.following_id as id from follows f
    where f.following_id not in (select id from excluded)
    group by f.following_id order by count(*) desc limit 30
  ),
  pool as (
    select id, 'mutual'::text as reason, shared from fof
    union all select id, 'friends_follow', shared from fol
    union all select id, 'nearby', 0 from near
    union all select id, 'popular', 0 from pop
  ),
  best as (
    select distinct on (id) id, reason, shared from pool
    order by id, case reason when 'mutual' then 1 when 'friends_follow' then 2 when 'nearby' then 3 else 4 end
  )
  select p.id, p.username, p.display_name, p.avatar_url, b.reason, b.shared
  from best b join profiles p on p.id = b.id
  -- random order, leaning towards the stronger reasons
  order by random() * case b.reason when 'mutual' then 0.4 when 'friends_follow' then 0.6 when 'nearby' then 0.8 else 1.0 end
  limit greatest(1, least(p_limit, 30));
$$;
revoke all on function public.suggested_accounts(int) from public, anon;
grant execute on function public.suggested_accounts(int) to authenticated;
