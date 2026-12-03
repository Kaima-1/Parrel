# Launch guide

## Before the first real user
- [ ] Every SQL script in `supabase/migrations` has been run, in order. Run 115 and read its result table.
- [ ] A verified domain is connected (Cloudflare free subdomains cannot send email or use Google sign in)
- [ ] Supabase: site URL and redirect URLs include your domain and `/auth/callback`
- [ ] Supabase: your own email sender is set (the built in one allows only a few emails an hour)
- [ ] Resend keys added, order emails and welcome emails tested with a real address
- [ ] R2 keys added, a photo and a video upload tested from a phone
- [ ] Paystack live keys added, one real small payment made and refunded
- [ ] Admin Overview: Setup status shows yes for every item, Security check is clean
- [ ] Restricted words list reviewed in Admin, Settings
- [ ] Terms, privacy policy, community guidelines, refund policy and seller policy read once and agreed

## Test on real devices (do not skip)
- [ ] iPhone Safari and the home screen app: scroll Settings, Product, Dashboard, Admin; open the chat list and a chat; type in every search box
- [ ] Android Chrome: same list
- [ ] iPad, portrait and landscape: Settings, Dashboard, Feed
- [ ] Desktop: resize the window from wide to narrow and back
- [ ] Rotate each phone while on the feed, a chat, a product and the media viewer

## The first week
- Invite 10 to 20 people you know, ask each one to place an order
- Watch Admin, Errors every day. Fix what repeats.
- Check Admin, Money check daily until you trust it
- Keep one list: what confused people. That list is your next patch.

## When something breaks
1. Admin, Errors: read the newest entries
2. Roll back with git: `git revert <commit>` then `git push origin main`
3. Tell the people affected, plainly and quickly
