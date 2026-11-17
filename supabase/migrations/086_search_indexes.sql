/* 086_search_indexes.sql
   Patch 17 extra. Speeds up search and tolerates typos (pg_trgm), and adds indexes for the feed and chat.
   Safe to run more than once. Can be run at any time after 079. */
create extension if not exists pg_trgm;

create index if not exists products_title_trgm on public.products using gin (title gin_trgm_ops);
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'brand') then
    create index if not exists products_brand_trgm on public.products using gin (brand gin_trgm_ops);
  end if;
end;
$$;
create index if not exists profiles_username_trgm on public.profiles using gin (username gin_trgm_ops);
create index if not exists profiles_display_name_trgm on public.profiles using gin (display_name gin_trgm_ops);
create index if not exists stores_name_trgm on public.stores using gin (name gin_trgm_ops);

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'posts' and column_name = 'created_at') then
    create index if not exists posts_user_created_idx on public.posts (user_id, created_at desc);
    create index if not exists posts_created_idx on public.posts (created_at desc);
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'messages' and column_name = 'created_at') then
    create index if not exists messages_conversation_created_idx on public.messages (conversation_id, created_at desc);
    create index if not exists messages_sender_created_idx on public.messages (sender_id, created_at desc);
  end if;
  create index if not exists follows_follower_idx on public.follows (follower_id);
  create index if not exists follows_following_idx on public.follows (following_id);
  create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
end;
$$;

/* Search that ranks typo friendly matches. The Explore search can call this later. */
create or replace function public.search_products(p_query text, p_category text default null, p_min integer default null, p_max integer default null, p_sort text default 'relevance', p_limit integer default 40)
returns setof public.products language sql stable set search_path = public, extensions as $$
  select p.* from public.products p
   where p.published = true
     and (p_category is null or p.category = p_category)
     and (p_min is null or p.price >= p_min)
     and (p_max is null or p.price <= p_max)
     and (coalesce(trim(p_query), '') = '' or p.title ilike '%' || trim(p_query) || '%' or similarity(p.title, p_query) > 0.25 or similarity(coalesce(p.brand, ''), p_query) > 0.4)
   order by
     case when p_sort = 'price_asc' then p.price end asc,
     case when p_sort = 'price_desc' then p.price end desc,
     case when p_sort = 'newest' then extract(epoch from p.created_at) end desc,
     case when p_sort = 'rating' then p.rating_avg end desc,
     similarity(p.title, coalesce(p_query, '')) desc
   limit least(coalesce(p_limit, 40), 100);
$$;
grant execute on function public.search_products(text, text, integer, integer, text, integer) to anon, authenticated;
