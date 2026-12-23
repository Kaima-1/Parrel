-- 141_mutual_friend_recommendations.sql
-- Recommendations require at least two mutual friends to follow an account.
-- People the viewer follows are excluded; eligible followers remain recommendable.
create or replace function public.suggested_accounts(p_limit int default 12)
returns table (s_id uuid, s_username text, s_display_name text, s_avatar_url text, s_reason text, s_shared int)
language sql stable security invoker set search_path = public as $$
  with me as (select auth.uid() as uid),
  blocked as (
    select blocked_id as id from public.blocks where blocker_id = (select uid from me)
    union select blocker_id from public.blocks where blocked_id = (select uid from me)
  ),
  friends as (
    select mine.following_id as id
      from public.follows mine
      join public.follows back
        on back.follower_id = mine.following_id
       and back.following_id = (select uid from me)
     where mine.follower_id = (select uid from me)
       and mine.following_id not in (select id from blocked)
  ),
  excluded as (
    select (select uid from me) as id
    union select following_id from public.follows where follower_id = (select uid from me)
    union select blocked_id from public.blocks where blocker_id = (select uid from me)
    union select blocker_id from public.blocks where blocked_id = (select uid from me)
  ),
  candidates as (
    select f.following_id as id, count(distinct fr.id)::int as shared
      from friends fr
      join public.follows f on f.follower_id = fr.id
     where f.following_id not in (select id from excluded)
     group by f.following_id
    having count(distinct fr.id) >= 2
  )
  select p.id, p.username, p.display_name, p.avatar_url, 'mutual'::text, c.shared
    from candidates c
    join public.profiles p on p.id = c.id
   order by random()
   limit greatest(1, least(p_limit, 30));
$$;
revoke all on function public.suggested_accounts(int) from public, anon;
grant execute on function public.suggested_accounts(int) to authenticated;

-- Product tray exposes only purchases from friends and two-or-more-friend recommendations.
drop function if exists public.product_friends_bought(uuid[]);
create function public.product_friends_bought(p_ids uuid[])
returns table (product_id uuid, buyer_id uuid, username text, display_name text, avatar_url text, buyer_group text, shared_count integer)
language sql stable security definer set search_path = public as $$
  with viewer as (select auth.uid() as uid),
  blocked as (
    select blocked_id as id from public.blocks where blocker_id = (select uid from viewer)
    union select blocker_id from public.blocks where blocked_id = (select uid from viewer)
  ),
  friends as (
    select mine.following_id as id
      from public.follows mine
      join public.follows back
        on back.follower_id = mine.following_id
       and back.following_id = (select uid from viewer)
     where mine.follower_id = (select uid from viewer)
       and mine.following_id not in (select id from blocked)
  ),
  purchases as (
    select distinct on (oi.product_id, o.buyer_id)
           oi.product_id, o.buyer_id, o.created_at
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
     where oi.product_id = any (p_ids)
       and o.buyer_id is not null
       and (select uid from viewer) is not null
       and o.buyer_id <> (select uid from viewer)
       and o.buyer_id not in (select id from blocked)
       and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')
     order by oi.product_id, o.buyer_id, o.created_at desc
  ),
  scored as (
    select p.product_id, p.buyer_id, p.created_at,
           exists (select 1 from friends fr where fr.id = p.buyer_id) as is_friend,
           count(distinct f.id)::int as shared_count
      from purchases p
      left join friends f on exists (
        select 1 from public.follows edge
         where edge.follower_id = f.id and edge.following_id = p.buyer_id
      )
     group by p.product_id, p.buyer_id, p.created_at
  )
  select s.product_id, s.buyer_id, pr.username, pr.display_name, pr.avatar_url,
         case when s.is_friend then 'friend' else 'other' end,
         s.shared_count
    from scored s
    join public.profiles pr on pr.id = s.buyer_id
   where s.is_friend or s.shared_count >= 2
   order by s.product_id, case when s.is_friend then 0 else 1 end, s.created_at desc;
$$;
revoke all on function public.product_friends_bought(uuid[]) from public, anon;
grant execute on function public.product_friends_bought(uuid[]) to authenticated;
