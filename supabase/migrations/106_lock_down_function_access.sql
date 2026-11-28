/* Patch 42. Function access review (development guide 5.1, 5.3).
   The review query showed 56 functions that run with the owner's rights and that a signed out visitor could call. Many of them
   move money or write notifications and audit records, and were meant for the server only. This script closes that.
   It is safe to run more than once, and it skips any function that does not exist. */

/* Part 1: money, queue and internal helper functions. The server (service role) only. */
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array[
         '_apply_discount', '_audit', '_notify', '_push_on_message', '_push_on_notification', '_queue_push', '_restock_order',
         '_set_order_status', '_setting', 'claim_push_batch', 'mark_checkout_failed', 'mark_checkout_paid', 'mark_payout_result',
         'queue_payouts', 'run_order_maintenance', 'set_payout_processing'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end $$;

/* Part 2: trigger functions. The database runs these itself when a row changes, so nobody needs to call them. */
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array[
         'block_guard_comments', 'block_guard_follows', 'block_guard_messages', 'enforce_product_plan_limits', 'keyword_guard',
         'limit_feedback_rate', 'protect_admin_hidden', 'rate_limit_guard', 'refresh_product_rating', 'review_purchase_guard',
         'set_post_product_verified', 'stores_mark_business'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

/* Part 3: functions the app calls for a signed in person. Signed out visitors lose access, signed in people keep it.
   Each of these also checks who is calling inside its own code. */
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array[
         'place_order', 'transition_order', 'open_dispute', 'respond_dispute', 'decide_dispute', 'block_user', 'validate_discount',
         'seller_balance', 'get_daily_sales', 'get_seller_kpis', 'get_seller_revenue', 'get_top_products', 'can_review_product',
         'record_post_view', 'admin_complete_refund', 'admin_overview', 'admin_resolve_report', 'admin_review_store',
         'admin_set_flag', 'admin_set_setting', 'admin_set_user_status'])
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end $$;

/* Part 4: from now on, a new function is not open to signed out visitors unless a script grants it on purpose */
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges in schema public revoke execute on functions from public;
