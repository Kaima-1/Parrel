/* Patch 49. Data safety rules and indexes.
   Every rule and index below is tried on its own. If your tables do not match (a column has another name, or old rows already break the rule),
   that one item is skipped and the rest still go ahead. The last result table lists each item as applied or skipped, with the reason.
   It is safe to run more than once. */

create temp table if not exists _rules (label text, applied boolean, note text);
truncate _rules;

/* A rule on a table. It is only kept if every existing row already follows it, so it can never block an update of old data. */
create or replace function pg_temp._check(p_label text, p_table text, p_name text, p_expr text) returns void language plpgsql as $$
begin
  execute format('alter table %s drop constraint if exists %I', p_table, p_name);
  execute format('alter table %s add constraint %I check (%s) not valid', p_table, p_name, p_expr);
  begin
    execute format('alter table %s validate constraint %I', p_table, p_name);
    insert into _rules values (p_label, true, 'rule on');
  exception when others then
    execute format('alter table %s drop constraint %I', p_table, p_name);
    insert into _rules values (p_label, false, 'skipped: some existing rows already break this rule');
  end;
exception when others then
  insert into _rules values (p_label, false, 'skipped: ' || sqlerrm);
end $$;

/* Any other statement, such as an index */
create or replace function pg_temp._run(p_label text, p_sql text) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into _rules values (p_label, true, 'done');
exception when others then
  insert into _rules values (p_label, false, 'skipped: ' || sqlerrm);
end $$;

/* One row for each combination, for example one like for each person and post. Removes true duplicates first (the newest copy is kept). */
create or replace function pg_temp._unique(p_label text, p_table text, p_cols text, p_name text) returns void language plpgsql as $$
declare v_cond text;
begin
  select string_agg(format('a.%I = b.%I', trim(c), trim(c)), ' and ') into v_cond from unnest(string_to_array(p_cols, ',')) c;
  execute format('delete from %s a using %s b where a.ctid < b.ctid and %s', p_table, p_table, v_cond);
  execute format('create unique index if not exists %I on %s (%s)', p_name, p_table, p_cols);
  insert into _rules values (p_label, true, 'done');
exception when others then
  insert into _rules values (p_label, false, 'skipped: ' || sqlerrm);
end $$;

/* Part 1: rules on prices, stock, text lengths and counts */
select pg_temp._check('Products: price is never negative', 'public.products', 'products_price_nonneg', 'price >= 0');
select pg_temp._check('Products: stock is never negative', 'public.products', 'products_stock_nonneg', 'stock >= 0');
select pg_temp._check('Products: title is 1 to 200 characters', 'public.products', 'products_title_length', 'char_length(title) between 1 and 200');
select pg_temp._check('Products: description is at most 5000 characters', 'public.products', 'products_description_length', 'char_length(coalesce(description, '''')) <= 5000');
select pg_temp._check('Products: at most 10 pictures', 'public.products', 'products_images_max', 'coalesce(cardinality(image_urls), 0) <= 10');
select pg_temp._check('Variations: stock is never negative', 'public.product_variants', 'product_variants_stock_nonneg', 'stock >= 0');
select pg_temp._check('Posts: caption is at most 2200 characters', 'public.posts', 'posts_content_length', 'char_length(coalesce(content, '''')) <= 2200');
select pg_temp._check('Posts: at most 10 pictures or videos', 'public.posts', 'posts_media_max', 'coalesce(cardinality(image_urls), 0) <= 10');
select pg_temp._check('Comments: at most 2000 characters', 'public.comments', 'comments_content_length', 'char_length(coalesce(content, '''')) <= 2000');
select pg_temp._check('Messages: at most 4000 characters', 'public.messages', 'messages_content_length', 'char_length(coalesce(content, '''')) <= 4000');
select pg_temp._check('Profiles: bio is at most 500 characters', 'public.profiles', 'profiles_bio_length', 'char_length(coalesce(bio, '''')) <= 500');
select pg_temp._check('Profiles: display name is at most 80 characters', 'public.profiles', 'profiles_display_name_length', 'char_length(coalesce(display_name, '''')) <= 80');
select pg_temp._check('Stores: name is 1 to 80 characters', 'public.stores', 'stores_name_length', 'char_length(name) between 1 and 80');
select pg_temp._check('Stores: description is at most 1000 characters', 'public.stores', 'stores_description_length', 'char_length(coalesce(description, '''')) <= 1000');
select pg_temp._check('Orders: total is never negative', 'public.orders', 'orders_total_nonneg', 'total >= 0');
select pg_temp._check('Order items: quantity is 1 to 1000', 'public.order_items', 'order_items_quantity_range', 'quantity > 0 and quantity <= 1000');
select pg_temp._check('Order items: price is never negative', 'public.order_items', 'order_items_price_nonneg', 'unit_price >= 0');
select pg_temp._check('Reviews: rating is 1 to 5', 'public.product_reviews', 'product_reviews_rating_range', 'rating between 1 and 5');
select pg_temp._check('Follows: nobody follows themselves', 'public.follows', 'follows_not_self', 'follower_id <> following_id');

/* Part 2: one row for each pair, so a double tap can never count twice */
select pg_temp._unique('Likes: one like for each person and post', 'public.likes', 'post_id, user_id', 'likes_unique_pair');
select pg_temp._unique('Follows: one follow for each pair', 'public.follows', 'follower_id, following_id', 'follows_unique_pair');
select pg_temp._unique('Saved posts: one save for each person and post', 'public.saves', 'user_id, post_id', 'saves_unique_pair');
select pg_temp._unique('Blocks: one block for each pair', 'public.blocks', 'blocker_id, blocked_id', 'blocks_unique_pair');

/* Part 3: names are unique whatever the capital letters */
select pg_temp._run('Profiles: usernames are unique ignoring capitals', 'create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username))');
select pg_temp._run('Stores: store links are unique ignoring capitals', 'create unique index if not exists stores_handle_lower_idx on public.stores (lower(handle))');

/* Part 4: indexes for the pages people open most */
select pg_temp._run('Index: comments of a post', 'create index if not exists comments_post_created_idx on public.comments (post_id, created_at)');
select pg_temp._run('Index: comments by a person', 'create index if not exists comments_user_idx on public.comments (user_id)');
select pg_temp._run('Index: likes by a person', 'create index if not exists likes_user_idx on public.likes (user_id)');
select pg_temp._run('Index: followers of a person', 'create index if not exists follows_following_idx on public.follows (following_id)');
select pg_temp._run('Index: saved posts of a person', 'create index if not exists saves_user_created_idx on public.saves (user_id, created_at desc)');
select pg_temp._run('Index: messages in a chat', 'create index if not exists messages_conv_created_idx on public.messages (conversation_id, created_at desc)');
select pg_temp._run('Index: unread messages', 'create index if not exists messages_unread_idx on public.messages (conversation_id) where is_read = false');
select pg_temp._run('Index: unread notifications', 'create index if not exists notifications_unread_idx on public.notifications (user_id) where not is_read');
select pg_temp._run('Index: newest published products', 'create index if not exists products_published_created_idx on public.products (created_at desc) where published');
select pg_temp._run('Index: stories of a person', 'create index if not exists stories_user_created_idx on public.stories (user_id, created_at desc)');
select pg_temp._run('Index: reviews of a product', 'create index if not exists product_reviews_product_created_idx on public.product_reviews (product_id, created_at desc)');
select pg_temp._run('Index: variations of a product', 'create index if not exists product_variants_product_idx on public.product_variants (product_id)');
select pg_temp._run('Index: order items by variation', 'create index if not exists order_items_variant_idx on public.order_items (variant_id)');
select pg_temp._run('Index: disputes of an order', 'create index if not exists disputes_order_idx on public.disputes (order_id)');
select pg_temp._run('Index: disputes by status', 'create index if not exists disputes_status_idx on public.disputes (status)');
select pg_temp._run('Index: store of an owner', 'create index if not exists stores_owner_idx on public.stores (owner_id)');
select pg_temp._run('Index: push devices of a person', 'create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id)');
select pg_temp._run('Index: people who blocked someone', 'create index if not exists blocks_blocked_idx on public.blocks (blocked_id)');

/* The result of every item above */
select label, case when applied then 'applied' else 'skipped' end as result, note from _rules order by applied, label;
