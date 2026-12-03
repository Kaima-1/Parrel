# Explaining Parrel in an interview

## Thirty second version
Parrel is a social shopping app for Nigerian fashion. Sellers open a store, post photos and videos with products attached, and shoppers browse a feed, message sellers and buy inside the app. Describe your own part here (for example: the web app, the database, payments and the admin tools) and name the people you built it with.

## Three minute version
- **Problem:** fashion sellers sell on Instagram and WhatsApp, and every sale is a chat, a bank transfer and a hope. Buyers have no tracking, sellers have no records.
- **What I built:** a feed, stores and products, chat, cart and checkout with Paystack, order tracking, refunds and disputes, seller payouts, a dashboard for sellers, and an admin console.
- **Stack:** Next.js, React, TypeScript, Tailwind, Supabase (Postgres with row level security), Cloudflare R2, web push.
- **Why these choices:** a free tier friendly stack, so the project can run with almost no budget.

## Questions to be ready for, and honest answers
- **How do you keep data safe?** Row level security on every table, functions that check who is calling, no direct table access for sensitive data (visit counts, AI usage), service keys only on the server, an audit log for admin actions.
- **How do you stop abuse?** A restricted words system that works on posts, messages and profile text, reports, warnings, suspensions, and chat only bans.
- **A hard bug you fixed:** the page kept jumping back to the top on iPhones. A listener meant to fix a floating bottom bar reset the scroll position whenever the visible area changed, and iOS changes it while you scroll. I found it by recording the screen, removed the reset, and wrote down the rule so it cannot return.
- **How do you handle copying pictures from other shops?** The server downloads them only from public https addresses, refuses private network addresses, follows a few redirects with a check at each one, limits size, and checks the real file type from its first bytes. It has unit tests.
- **What would you do next?** More analytics (profile, store and product views are in), real device test runs before each release, and a verified domain for email and Google sign in.

## Numbers to know before you walk in
Fill these in from the admin Overview the day before: users, stores, products, orders, paid orders in the last 30 days.

## Demo order (five minutes)
1. Feed and a post with a product
2. The product page and checkout
3. The seller dashboard (Manage store)
4. Creator insights
5. Admin console, Money check
