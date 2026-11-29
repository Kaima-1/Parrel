# Environment variables

Every setting the app reads, what it does, and what happens when it is missing. The names are also listed in `.env.example`.

| Name | What it is | If it is missing |
| --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | The address of your Supabase project | The app cannot start |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | The public Supabase key. Safe in the browser because row security protects the data | The app cannot start |
| SUPABASE_SERVICE_ROLE_KEY | The server only Supabase key. It bypasses row security | Payments, emails, file cleanup, push and account deletion stop working |
| NEXT_PUBLIC_SITE_URL | The public address of the site | Links in emails and the sitemap point at localhost |
| R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL | Cloudflare R2 file storage | Uploads fail, and file cleanup does nothing |
| CRON_SECRET | A long random phrase the scheduled jobs send | The job addresses refuse every request |
| RESEND_API_KEY, EMAIL_FROM | Order and support emails through Resend | No emails are sent. Notifications inside the app still work |
| NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | Web push alerts | No push alerts. Notifications inside the app still work |
| PAYSTACK_SECRET_KEY | Paystack payments | Checkout cannot take payment |
| SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET | The Shopify import | The Shopify import is unavailable. The CSV import still works |

## Rules

1. Only names that start with NEXT_PUBLIC_ reach the browser. Anything else stays on the server.
2. After you change a value, deploy again. Values are read when the app starts.
3. If a key is ever shown in a screenshot, a chat or a public repository, make a new one at once and replace the old one.

## Scheduled jobs

Two addresses must be called on a schedule with the header `Authorization: Bearer <CRON_SECRET>`:

* `/api/cron/maintenance` every 10 minutes. It cancels unpaid orders, completes old orders, sends alerts and emails, deletes unused files, sends the Monday summary and does the daily housekeeping.
* `/api/cron/payouts` as your payout schedule needs. Leave it off until payments are live.
