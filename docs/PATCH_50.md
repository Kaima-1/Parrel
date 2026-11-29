# Patch 50

## What is new
1. **Seller replies to reviews.** On a product page the seller sees a Reply button under every review. The reply is public. A buyer can never write text in the reply column (a database trigger blocks it). The reviewer gets a notice on the first reply.
2. **Questions and answers on products.** Signed in shoppers ask from the product page. Only the seller answers. Limits: 5 questions an hour, 3 waiting questions per product, 2 links at most. The asker gets a notice when answered. Admins see a Hide button.
3. **Seller Questions inbox.** New dashboard tab, waiting questions first.
4. **Low stock and sold out notices for sellers.** Uses each product's "Low stock alert at" number. One notice per drop. Never fires for the seller's own edits. A problem in it can never block an order.
5. **Private order notes.** Only the seller of the order can read or write them. They live in their own table, so the buyer can never see them.
6. **Help centre** has three new answers.
7. **Tests.** 20 new tests for the question, answer and note checks (src/lib/qa.test.ts).

## SQL to run
`supabase/migrations/121_replies_questions_stock_notes.sql`. Safe to run twice. The last statement shows a table of what is ready.

## Things to try
- As a buyer who received a product: write a review. As the seller: open the product, tap Reply under it. Back as the buyer: look for the notice.
- As a signed in shopper: ask a question on someone else's product. As the seller: Dashboard, Questions, Answer.
- As the seller, set a product's low stock number to 5 and stock to 8. Place a test order for 4 as a buyer. The seller should get "running low: 4 left".
- Open an order in the seller dashboard, add a private note, then check the buyer's order page shows nothing of it.

## Not done on purpose
- No admin screen for deleting reviews. The function `admin_delete_review(review_id, reason)` exists and can be called from the SQL editor; it writes to the audit log.
- Reporting a question has no button yet. Admins can hide a question where it appears.
