/* Patch 50. Seller replies to reviews, questions and answers on products, low stock and sold out notices for sellers,
   and private notes on orders. Safe to run more than once. */

/* ---------------------------------------------------------------------------------------------------------------
   Part 1: sellers can reply to reviews of their products.
   Only the seller of the product can write a reply. A reviewer can never put text in the reply column themselves.
   --------------------------------------------------------------------------------------------------------------- */
alter table public.product_reviews add column if not exists seller_reply text;
alter table public.product_reviews add column if not exists seller_reply_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'product_reviews_reply_length' and conrelid = 'public.product_reviews'::regclass) then
    alter table public.product_reviews add constraint product_reviews_reply_length
      check (seller_reply is null or char_length(seller_reply) <= 1000) not valid;
  end if;
exception when others then null;
end;
$$;

create or replace function public.guard_review_reply()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('parrel.review_reply', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.seller_reply := null;
    new.seller_reply_at := null;
  else
    new.seller_reply := old.seller_reply;
    new.seller_reply_at := old.seller_reply_at;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_review_reply() from public, anon, authenticated;
drop trigger if exists product_reviews_reply_guard on public.product_reviews;
create trigger product_reviews_reply_guard before insert or update on public.product_reviews
  for each row execute function public.guard_review_reply();

/* The seller writes, edits or clears (empty text) the reply to one review */
create or replace function public.reply_to_review(p_review uuid, p_reply text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_reviewer uuid; v_product uuid; v_title text; v_owner uuid; v_store text; v_old text;
  v_text text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  if v_me is null then raise exception 'Please sign in.'; end if;
  select r.user_id, r.product_id, r.seller_reply into v_reviewer, v_product, v_old
    from public.product_reviews r where r.id = p_review;
  if v_product is null then raise exception 'That review no longer exists.'; end if;
  select p.title, s.owner_id, s.name into v_title, v_owner, v_store
    from public.products p join public.stores s on s.id = p.store_id where p.id = v_product;
  if v_owner is distinct from v_me then raise exception 'Only the seller of this product can reply to its reviews.'; end if;
  if v_text is not null and char_length(v_text) > 1000 then raise exception 'Keep your reply under 1000 characters.'; end if;

  perform set_config('parrel.review_reply', '1', true);
  update public.product_reviews
     set seller_reply = v_text, seller_reply_at = case when v_text is null then null else now() end
   where id = p_review;
  perform set_config('parrel.review_reply', '', true);

  if v_text is not null and v_old is null and v_reviewer is not null and v_reviewer <> v_me then
    perform public._notify(v_reviewer, 'system', coalesce(v_store, 'The seller') || ' replied to your review of "' || coalesce(v_title, 'a product') || '".',
      '/product/' || v_product || '#reviews', null, 'system');
  end if;
end;
$$;
revoke all on function public.reply_to_review(uuid, text) from public, anon;
grant execute on function public.reply_to_review(uuid, text) to authenticated;

/* ---------------------------------------------------------------------------------------------------------------
   Part 2: questions and answers on products.
   Anyone can read them. Signed in people ask through a function that limits spam. Only the seller answers.
   --------------------------------------------------------------------------------------------------------------- */
create table if not exists public.product_questions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  asker_id uuid not null references auth.users(id) on delete cascade,
  question text not null check (char_length(question) between 5 and 400),
  answer text check (answer is null or char_length(answer) <= 1000),
  answered_by uuid references auth.users(id) on delete set null,
  answered_at timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists product_questions_product_idx on public.product_questions (product_id, created_at desc);
create index if not exists product_questions_asker_idx on public.product_questions (asker_id, created_at desc);
create index if not exists product_questions_waiting_idx on public.product_questions (product_id) where answer is null;

alter table public.product_questions enable row level security;
revoke all on public.product_questions from anon, authenticated;
grant select on public.product_questions to anon, authenticated;
grant delete on public.product_questions to authenticated;

drop policy if exists "questions read" on public.product_questions;
create policy "questions read" on public.product_questions for select to anon, authenticated
  using (not hidden or asker_id = auth.uid() or public.is_admin());
drop policy if exists "questions delete own" on public.product_questions;
create policy "questions delete own" on public.product_questions for delete to authenticated
  using (asker_id = auth.uid() or public.is_admin());

/* Ask a question. Limits: 5 questions an hour, 3 unanswered questions per product, at most 2 links in the text. */
create or replace function public.ask_product_question(p_product uuid, p_question text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_text text := btrim(regexp_replace(coalesce(p_question, ''), '[ \t]+', ' ', 'g'));
  v_title text; v_owner uuid; v_id uuid;
begin
  if v_me is null then raise exception 'Please sign in to ask a question.'; end if;
  if char_length(v_text) < 5 then raise exception 'Write a little more so the seller can help.'; end if;
  if char_length(v_text) > 400 then raise exception 'Keep your question under 400 characters.'; end if;
  if (select count(*) from regexp_matches(v_text, 'https?://|www\.', 'gi')) > 2 then raise exception 'Please remove some links from your question.'; end if;

  select p.title, s.owner_id into v_title, v_owner
    from public.products p join public.stores s on s.id = p.store_id
   where p.id = p_product and p.published and not coalesce(p.admin_hidden, false);
  if v_title is null then raise exception 'This product is not available.'; end if;
  if v_owner = v_me then raise exception 'You cannot ask a question on your own product.'; end if;
  if public.is_blocked(v_me, v_owner) then raise exception 'You cannot ask a question on this product.'; end if;

  if (select count(*) from public.product_questions q where q.asker_id = v_me and q.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You are asking very quickly. Please wait a little and try again.';
  end if;
  if (select count(*) from public.product_questions q where q.asker_id = v_me and q.product_id = p_product and q.answer is null) >= 3 then
    raise exception 'You already have questions waiting on this product. Please wait for the seller to answer.';
  end if;

  insert into public.product_questions (product_id, asker_id, question) values (p_product, v_me, v_text) returning id into v_id;
  perform public._notify(v_owner, 'system', 'New question on "' || v_title || '": ' || left(v_text, 120), '/dashboard/questions', null, 'system');
  return v_id;
end;
$$;
revoke all on function public.ask_product_question(uuid, text) from public, anon;
grant execute on function public.ask_product_question(uuid, text) to authenticated;

/* The seller answers, edits the answer, or clears it (empty text) */
create or replace function public.answer_product_question(p_question uuid, p_answer text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_asker uuid; v_product uuid; v_title text; v_owner uuid; v_old text;
  v_text text := nullif(btrim(coalesce(p_answer, '')), '');
begin
  if v_me is null then raise exception 'Please sign in.'; end if;
  select q.asker_id, q.product_id, q.answer into v_asker, v_product, v_old from public.product_questions q where q.id = p_question;
  if v_product is null then raise exception 'That question no longer exists.'; end if;
  select p.title, s.owner_id into v_title, v_owner from public.products p join public.stores s on s.id = p.store_id where p.id = v_product;
  if v_owner is distinct from v_me then raise exception 'Only the seller of this product can answer.'; end if;
  if v_text is not null and char_length(v_text) > 1000 then raise exception 'Keep your answer under 1000 characters.'; end if;

  update public.product_questions
     set answer = v_text,
         answered_by = case when v_text is null then null else v_me end,
         answered_at = case when v_text is null then null else now() end
   where id = p_question;

  if v_text is not null and v_old is null and v_asker <> v_me then
    perform public._notify(v_asker, 'system', 'The seller answered your question about "' || coalesce(v_title, 'a product') || '".', '/product/' || v_product || '#questions', null, 'system');
  end if;
end;
$$;
revoke all on function public.answer_product_question(uuid, text) from public, anon;
grant execute on function public.answer_product_question(uuid, text) to authenticated;

/* Seller inbox: questions on my products, waiting ones first */
create or replace function public.my_store_questions(p_limit integer default 100)
returns table (id uuid, product_id uuid, product_title text, question text, answer text, created_at timestamptz, answered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select q.id, q.product_id, p.title::text, q.question, q.answer, q.created_at, q.answered_at
    from public.product_questions q
    join public.products p on p.id = q.product_id
    join public.stores s on s.id = p.store_id
   where s.owner_id = auth.uid() and not q.hidden
   order by (q.answer is null) desc, q.created_at desc
   limit greatest(1, least(coalesce(p_limit, 100), 200));
$$;
revoke all on function public.my_store_questions(integer) from public, anon;
grant execute on function public.my_store_questions(integer) to authenticated;

/* Number of waiting questions, for the seller dashboard badge */
create or replace function public.my_waiting_question_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer
    from public.product_questions q
    join public.products p on p.id = q.product_id
    join public.stores s on s.id = p.store_id
   where s.owner_id = auth.uid() and q.answer is null and not q.hidden;
$$;
revoke all on function public.my_waiting_question_count() from public, anon;
grant execute on function public.my_waiting_question_count() to authenticated;

/* Admin moderation: hide or show a question, and remove a review. Both go in the audit log. */
create or replace function public.admin_hide_question(p_question uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.product_questions set hidden = coalesce(p_hidden, true) where id = p_question;
  perform public._audit(case when coalesce(p_hidden, true) then 'hide_question' else 'show_question' end, 'product_question', p_question::text, '{}'::jsonb);
end;
$$;
revoke all on function public.admin_hide_question(uuid, boolean) from public, anon;
grant execute on function public.admin_hide_question(uuid, boolean) to authenticated;

create or replace function public.admin_delete_review(p_review uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  delete from public.product_reviews where id = p_review;
  perform public._audit('delete_review', 'product_review', p_review::text, jsonb_build_object('reason', left(coalesce(p_reason, ''), 300)));
end;
$$;
revoke all on function public.admin_delete_review(uuid, text) from public, anon;
grant execute on function public.admin_delete_review(uuid, text) to authenticated;

/* ---------------------------------------------------------------------------------------------------------------
   Part 3: the seller is told when a product runs low or sells out. Once per drop, never on the seller's own edits.
   A problem here can never block an order.
   --------------------------------------------------------------------------------------------------------------- */
create or replace function public.notify_seller_low_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_thr integer; v_new integer := coalesce(new.stock, 0); v_old integer := coalesce(old.stock, 0);
begin
  begin
    if not coalesce(new.published, false) or new.store_id is null or v_new >= v_old then return new; end if;
    v_thr := greatest(coalesce(new.low_stock_threshold, 5), 1);
    if not ((v_old > v_thr and v_new <= v_thr) or (v_old > 0 and v_new <= 0)) then return new; end if;
    select owner_id into v_owner from public.stores where id = new.store_id;
    if v_owner is null or v_owner is not distinct from auth.uid() then return new; end if;
    if v_new <= 0 then
      perform public._notify(v_owner, 'system', '"' || new.title || '" is sold out.', '/dashboard/products/' || new.id || '/edit', null, 'system');
    else
      perform public._notify(v_owner, 'system', '"' || new.title || '" is running low: ' || v_new || ' left.', '/dashboard/products/' || new.id || '/edit', null, 'system');
    end if;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.notify_seller_low_stock() from public, anon, authenticated;
drop trigger if exists products_low_stock_notice on public.products;
create trigger products_low_stock_notice after update of stock on public.products
  for each row when (new.stock is distinct from old.stock) execute function public.notify_seller_low_stock();

/* ---------------------------------------------------------------------------------------------------------------
   Part 4: private notes on orders. In their own table so the buyer can never read them.
   --------------------------------------------------------------------------------------------------------------- */
create table if not exists public.order_seller_notes (
  order_id uuid primary key references public.orders(id) on delete cascade,
  note text not null check (char_length(note) between 1 and 500),
  updated_at timestamptz not null default now()
);

create or replace function public._i_sell_order(p_order uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o join public.stores s on s.id = o.store_id
     where o.id = p_order and s.owner_id = auth.uid()
  );
$$;
revoke all on function public._i_sell_order(uuid) from public, anon;
grant execute on function public._i_sell_order(uuid) to authenticated;

alter table public.order_seller_notes enable row level security;
revoke all on public.order_seller_notes from anon, authenticated;
grant select, insert, update, delete on public.order_seller_notes to authenticated;
drop policy if exists "order notes seller" on public.order_seller_notes;
create policy "order notes seller" on public.order_seller_notes for all to authenticated
  using (public._i_sell_order(order_id)) with check (public._i_sell_order(order_id));

create or replace function public.touch_order_note()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;
revoke all on function public.touch_order_note() from public, anon, authenticated;
drop trigger if exists order_seller_notes_touch on public.order_seller_notes;
create trigger order_seller_notes_touch before update on public.order_seller_notes
  for each row execute function public.touch_order_note();

/* ---------------------------------------------------------------------------------------------------------------
   Part 5: a result you can read in the SQL editor
   --------------------------------------------------------------------------------------------------------------- */
select item, case when ok then 'ready' else 'MISSING' end as status
from (values
  ('Review replies: column', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'product_reviews' and column_name = 'seller_reply')),
  ('Review replies: guard trigger', exists (select 1 from pg_trigger where tgname = 'product_reviews_reply_guard')),
  ('Questions: table', to_regclass('public.product_questions') is not null),
  ('Questions: ask function', to_regprocedure('public.ask_product_question(uuid,text)') is not null),
  ('Questions: answer function', to_regprocedure('public.answer_product_question(uuid,text)') is not null),
  ('Low stock notice: trigger', exists (select 1 from pg_trigger where tgname = 'products_low_stock_notice')),
  ('Order notes: table', to_regclass('public.order_seller_notes') is not null)
) as t(item, ok);
