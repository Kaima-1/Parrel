# Data protection (Nigeria)

This is a working checklist, not legal advice. Have a Nigerian lawyer read it before launch.
The law that applies is the Nigeria Data Protection Act 2023 (NDPA), regulated by the Nigeria Data Protection Commission (NDPC).

## What Parrel stores about people
- Account: email, username, name, profile picture, bio, account type
- Activity: posts, comments, likes, follows, saved items, messages, notifications
- Shopping: orders, delivery addresses, phone numbers, reviews, refunds
- Sellers: store details, products, payout details, verification documents
- Technical: error reports, push subscriptions, visit counts (one count per person per day, shown only to the owner)
- Payment card details are handled by Paystack. Parrel does not store card numbers.

## Duties to plan for
- A clear privacy policy that says what you collect, why, who receives it (Supabase, Cloudflare, Paystack, Resend) and how long you keep it
- A lawful reason for each use. Most of Parrel runs on contract (running the account and orders) and consent (push alerts, marketing)
- People can ask for their data, a correction, or deletion. Settings, Your data already offers export and account deletion. Reply to other requests within 30 days.
- Protect the data: row level security stays on, service keys stay on the server, admin actions are audited
- If personal data is exposed, tell the NDPC within 72 hours and tell the people affected without delay when there is a risk to them
- Appoint someone responsible for data protection (you, at first) and write the name in the privacy policy
- Check with a lawyer whether Parrel must register with the NDPC as a data controller of major importance once it grows

## Children
- The sign up flow should require 18 or older, or a clear rule for under 18. Decide this before launch and write it in the terms.

## Records to keep
- Which third parties receive data, and what each one gets
- A short log of every data request and what was done
- A short log of every incident
