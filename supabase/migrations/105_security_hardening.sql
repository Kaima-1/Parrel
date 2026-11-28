/* Patch 41. Security hardening (development guide 5.1 to 5.4). */

/* Part 1: remove the raw SQL helper from migration 003.
   public.execute_sql(text) runs any text as the database owner. It was only granted to service_role, but it was never revoked
   from the default public grant, so any visitor could have called it through the API. Nothing in the app uses it. */
drop function if exists public.execute_sql(text);

/* Part 2: migration 003 gave anon and authenticated every privilege on these tables. Row security limits reads and writes,
   but TRUNCATE ignores row security, so the extra privileges are removed. */
revoke truncate, references, trigger on table
  public.carts, public.cart_items, public.orders, public.order_items,
  public.stores, public.categories, public.products, public.profiles
from anon, authenticated;

