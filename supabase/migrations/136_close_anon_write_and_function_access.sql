-- 136_close_anon_write_and_function_access.sql
-- The admin security check listed 70 tables a signed out visitor could write to, two order rules that allow any row,
-- and eleven functions a signed out visitor could run. Nothing in the app writes while signed out: checkout calls
-- place_order, which refuses a missing user. This closes all of it. Safe to run more than once.

-- Part 1: signed out visitors lose write access to every table, now and for tables added later.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
alter default privileges in schema public revoke insert, update, delete, truncate, references, trigger on tables from anon;

-- Part 2: the guest order rules from the first build, and the seller rule that lets a seller change any column of
-- their orders directly. Order rows only change through place_order and transition_order, which check every step.
drop policy if exists "Anyone can insert orders" on public.orders;
drop policy if exists "Anyone can insert order items" on public.order_items;
drop policy if exists "Sellers can update their orders" on public.orders;

-- Part 3: functions the database runs itself, or that only the server uses. Nobody needs to call these from the API.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array['chat_ban_guard', 'handle_new_user', 'is_blocked', 'rls_auto_enable'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

-- Part 4: order helpers and the word check. Signed out visitors lose them, signed in people keep them.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array['check_order_ownership', 'contains_restricted_word', 'is_order_buyer', 'is_order_seller'])
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
