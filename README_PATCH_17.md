# Parrel patch 17

## 1. Run the SQL (Supabase dashboard, SQL Editor), in this order
079_order_lifecycle.sql
080_payments_ledger_payouts.sql
081_place_order_v2.sql
082_disputes_reviews_ratings.sql
083_social_safety.sql
084_admin_console.sql
086_search_indexes.sql
085_make_me_admin.sql (edit YOUR_USERNAME first)

Run 077_lock_direct_order_inserts.sql last if it is not already applied.

## 2. Add to .env.local (project root)
SUPABASE_SERVICE_ROLE_KEY
CRON_SECRET
PAYSTACK_SECRET_KEY (leave empty for now)
NEXT_PUBLIC_SITE_URL (optional)

## 3. Apply the files
Terminal directory: C:\Users\kaima\Desktop\Parrel
Expand-Archive -Path "$HOME\Downloads\parrel_patch_17.zip" -DestinationPath . -Force
npm run dev

## 4. Test the whole flow in test mode
Order something, then as the seller: Dashboard, Orders, Mark packed, Mark shipped.
As the buyer: My orders, Confirm delivery, Complete order, then write a review.
Seller: Dashboard, Payouts, add bank details, Withdraw.
Admin: More menu, Admin console.

## 5. Going live with Paystack later
In Admin console, Settings, set payment_mode to "paystack".
Paystack dashboard, Settings, API: webhook URL is https://YOUR_SITE/api/paystack/webhook
GitHub repository secrets: SITE_URL, CRON_SECRET
