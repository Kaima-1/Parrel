# Database map

The migration files in `supabase/migrations`, in the order they must be run. Run each one once in the Supabase SQL editor. Files before 071 were set up by hand before this list was kept.

Rules for adding one: the number is the next one in the list with no gaps, the file starts with a comment that says what it does, and it is safe to run twice.

| File | What it does |
| --- | --- |
| 071_hidden_messages.sql |  |
| 072_store_overhaul.sql |  |
| 073_discount_validation.sql | Patch 14: let buyers check a store discount code safely |
| 075_place_order.sql | 075_place_order.sql: create one store's order on the database side, with prices, shipping, discount and stock all worked out here |
| 076_discount_rules.sql | 076_discount_rules.sql: expiry, minimum order, usage limits, one use per customer, single product codes, sale item exclusion, and no duplicate codes |
| 077_lock_direct_order_inserts.sql | 077_lock_direct_order_inserts.sql: run this LAST, only after a test order through place_order has worked |
| 078_fix_variant_lookup.sql | 078_fix_variant_lookup.sql: fixes the error 'record v_var is not assigned yet' in validate_discount and place_order by using plain variables instead of a record |
| 079_order_lifecycle.sql | 079_order_lifecycle.sql Patch 17, part 1 of 7 |
| 080_payments_ledger_payouts.sql | 080_payments_ledger_payouts.sql Patch 17, part 2 of 7 |
| 081_place_order_v2.sql | 081_place_order_v2.sql Patch 17, part 3 of 7 |
| 082_disputes_reviews_ratings.sql | 082_disputes_reviews_ratings.sql Patch 17, part 4 of 7 |
| 083_social_safety.sql | 083_social_safety.sql Patch 17, part 5 of 7 |
| 084_admin_console.sql | 084_admin_console.sql Patch 17, part 6 of 7 |
| 085_make_me_admin.sql | 085_make_me_admin.sql Patch 17, part 7 of 7 |
| 086_search_indexes.sql | 086_search_indexes.sql Patch 17 extra |
| 087_security_audit.sql | 087_security_audit.sql: guide item 5.1 |
| 088_push_notifications.sql | 088_push_notifications.sql: guide item 5.19 |
| 090_pinned_posts.sql |  |
| 091_policy_hygiene.sql |  |
| 092_unique_post_views.sql |  |
| 093_move_media_links_to_r2.sql | Function: rewrite old Supabase post_media links to the R2 address |
| 094_setup.sql | 094_setup.sql Records setup that was applied by hand in the SQL editor of the new project |
| 095_adverts.sql |  |
| 096_accounts_and_post_products.sql |  |
| 097_hidden_posts_and_view_fix.sql |  |
| 098_recount_views.sql |  |
| 099_post_options.sql |  |
| 100_feedback_and_product_moderation_and_subscriptions_entitlements.sql | In app help and feedback (guide 5.16, 5.22), admin product moderation (guide 4.24), subscriptions and plan limits (development guide 4.15 to 4.22) |
| 101_weekly_metrics.sql | Weekly beta numbers for the admin console (development guide 5.23): sign ups, stores opened, products listed, orders, repeat buyers, posts, messages and the day |
| 102_platform_usage.sql | Free plan usage for the admin console (development guide 5.15): database size, stored files and the biggest tables, so the team sees a limit coming before it is |
| 103_review_posts_and_notices.sql | Review posts from completed orders (development guide 3.23), notices for support replies and hidden products, and a few indexes for the pages that read the most |
| 104_count_real_account_views.sql | Replaced by 107_post_views_rebuild.sql |
| 105_security_hardening.sql | Security hardening (development guide 5.1 to 5.4) |
| 106_lock_down_function_access.sql | Function access review (development guide 5.1, 5.3) |
| 107_post_views_rebuild.sql | Rebuild post view counting on a table this script owns |
| 108_order_emails_and_sales_range.sql | Order emails (development guide 3.34, 2.31) and the 7 or 30 day sales view (guide 2.45) |
| 109_file_cleanup_queue.sql | Delete files that nothing uses any more (development guide 1.17, 5.12) |
| 110_stock_alerts_and_replaced_files.sql | Back in stock alerts, and cleanup of pictures that were replaced (not only deleted) |
| 111_saved_products.sql | Saved products, with a notice when the price of a saved product drops |
| 112_error_log_hashtags_size_guide.sql | A free error log, trending hashtags, and size guides for stores |
| 113_referrals.sql | Invite friends: a referral link for every person, and who joined through it |
| 114_weekly_digest_and_queue_health.sql | A weekly summary for sellers, and a health check of the background queues for the admin console |
| 115_data_rules_and_indexes.sql | Data safety rules and indexes |
| 116_account_rules_and_retention.sql | Rules for usernames and store links, and a fuller daily housekeeping job |
| 117_security_report_welcome_support_tools.sql | A security report for the admin console, a welcome notice for new accounts, and a support tool to look up an email |
| 118_site_notice_and_broadcast_audience.sql | A banner for the whole site (for example planned downtime), and announcements that can go to everyone, sellers only or buyers only |
| 119_admin_alerts.sql | Admins hear about new problems without having to look |
| 120_remove_plan_limits.sql | Switch off plan limits for now |
