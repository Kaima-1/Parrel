/* Patch 49. Switch off plan limits for now.
   An early version of patch 36 added limits to products (20 products and 5 pictures each on the Free plan). If that script was run, those limits are
   still active, and they would stop sellers from adding or importing more than 20 products while plans are not ready.
   This only removes the check that enforces them. The plan tables and functions stay, ready for when plans are decided.
   It does nothing if the limits were never added. Safe to run more than once. */

drop trigger if exists products_plan_limits on public.products;
