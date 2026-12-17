-- 140_friends_bought_followed_only.sql
-- Community purchase on product cards only reflects people the signed in shopper follows.
-- Replaces the 139 function (which also returned an all-buyer count). Safe to run more than once.

drop function if exists public.product_friends_bought(uuid[]);

create or replace function public.product_friends_bought(p_ids uuid[])
returns table (product_id uuid, buyer_id uuid, username text, display_name text, avatar_url text)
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
      join public.follows f on f.following_id = o.buyer_id and f.follower_id = auth.uid()
     where oi.product_id = any (p_ids)
       and o.buyer_id is not null
       and auth.uid() is not null
       and o.status in ('paid', 'packed', 'shipped', 'delivered', 'completed')
     order by oi.product_id, o.buyer_id, o.created_at desc
  )
  select b.product_id, b.buyer_id, pr.username, pr.display_name, pr.avatar_url
    from buyers b
    join public.profiles pr on pr.id = b.buyer_id
   order by b.product_id, b.created_at desc;
$$;

revoke all on function public.product_friends_bought(uuid[]) from public, anon;
grant execute on function public.product_friends_bought(uuid[]) to authenticated;
