/* 077_lock_direct_order_inserts.sql: run this LAST, only after a test order through place_order has worked */

/* Part 1: make sure row security is on for the order tables */
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

/* Part 2: remove every INSERT policy on orders and order_items, so orders can only be created by place_order */
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and tablename in ('orders', 'order_items')
       and cmd = 'INSERT'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;

/* Part 3: show what policies remain, so you can confirm buyers and sellers can still read their orders */
select tablename, policyname, cmd from pg_policies
 where schemaname = 'public' and tablename in ('orders', 'order_items')
 order by tablename, cmd;
