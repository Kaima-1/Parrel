-- 139_friends_bought.sql
-- Product cards show the community purchase row: avatars of people you follow who bought the product
-- plus the total number of buyers. Orders are private to buyer and seller, so this function returns
-- only followed buyers' public profile fields and the aggregate buyer count. Safe to run more than once.

create or replace function public.product_friends_bought(p_ids uuid[])
returns table (product_id uuid, buyer_id uuid, username text, display_name text, avatar_url text, bought_count integer)
language sql
stable
security definer
set search_path = public
as $$
  with buyers as (
    select distinct on (oi.product_id, o.buyer_id)
           oi.product_id, o.buyer_id, o.created_at
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
     where oi.product_id = any (p_ids)
       and o.buyer_id is not null
       and auth.uid() is not null
       and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')
     order by oi.product_id, o.buyer_id, o.created_at desc
  ),
  counted as (
    select product_id, buyer_id, created_at,
           (count(*) over (partition by product_id))::int as bought_count
      from buyers
  )
  select c.product_id, c.buyer_id, pr.username, pr.display_name, pr.avatar_url, c.bought_count
    from counted c
    join public.profiles pr on pr.id = c.buyer_id
    join public.follows f on f.following_id = c.buyer_id and f.follower_id = auth.uid()
   order by c.product_id, c.created_at desc;
$$;

revoke all on function public.product_friends_bought(uuid[]) from public, anon;
grant execute on function public.product_friends_bought(uuid[]) to authenticated;
