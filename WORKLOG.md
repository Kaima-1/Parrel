# Parrel worklog

Read at session start and after context compaction. Update after meaningful decisions. Short bullets; keep under 50 lines; delete stale entries.

## Current state
- Explore shop navigation now groups existing categories into All, Men, Women, Kids, Accessories and More; the six department tabs are evenly distributed on desktop and horizontally scrollable on mobile. Filters use the shared filter icon and remain expandable. Gender-specific subcategory navigation is deliberately deferred for product discussion.
g

Read at session start and after context compaction. Update after meaningful decisions. Short bullets; keep under 50 lines; delete stale entries.

## Current state
- Task (ship): Fit check uncalibrated UX (brief #108) — `needs_calibration` now shows "Size comparison only" with a single comparison note and neutral "Comparison only" size badges instead of repeated "Could not assess"/"Not calibrated" labels (those remain for real missing data and calibrated rules); friendlier engine explanation; non-blocking "Check your saved measurements" amber warning when saved waist is larger than saved hip with link to `/profile/measurements`.
- Task (ship): Parrel Fit test seed — `supabase/seed/dummy_fit_measurements.sql` adds clearly marked dummy garment measurements to up to 8 existing published women/men products (one per garment type per shop category), writes both variant `fit_measurements` and the name-keyed backup, sets fit metadata, and includes a rollback block. Test-only; do not turn into a migration.
- Task (ship): Parrel Fit sex/body-type profile and gradual prompting (patch 147) — optional body sex (`female`/`male`) in `fit_profiles.details.body_info` with three conventional build options per sex (female: Slim/Curvy/Plus size; male: Slim/Athletic/Plus size), sex-aware Bust/Chest labels, partial bodyInfo updates, optional onboarding step 2 (fit preference, sex, bust/chest, waist, hip), fit check limited to women/men products with garment-only missing-measurement prompts and an unset-sex question, and a 14-day-snoozed cart fit reminder. Docs: `docs/fit-measurement-api-v1.md`, `PATCH_NOTES_147.md`, UIUX briefs #105–#107. No new migration; still apply migration 146 and run `npm run deploy`.
- Task (ship): Parrel Fit assessment layer — explicit body↔garment mapping, rule registry (empty `0-uncalibrated` library; draft/tailor-reviewed/pilot-validated levels; category + intended fit + preference + style matching), engine v1.1 with asymmetric interval penalties, critical constraints, garment-only dimensions, confidence rubric and alternatives; `/api/v1/fit/assess` now honours consent, published status, intended fit, material and style; new `/api/v1/fit/evaluate` and `/api/v1/fit/feedback` endpoints; migration 146 adds `oversized` preference and RLS `fit_feedback`; profile/seller/fit-result UI updated (briefs #103/#104). Docs: `docs/fit-measurement-api-v1.md`, `PATCH_NOTES_146.md`. Before deploying, apply migration 146 in Supabase; rule sets remain intentionally empty until tailor review and physical validation.
- Task (ship): upgraded 3D avatar with realistic anthropometric proportions (neck, underbust, tapered limbs) and a dynamic physics/draping engine that simulates breathing sways and fabric volume changes on tops and bottoms.
- Task (/ship): removed fit check logic and buttons from product page, removed avatar button/page/measurements page, removed outfit page but kept outfit button on profile banner. Type check passed.
- Task (/ship): deleted outfit page (kept button non-functional), removed avatar card from profile edit page. Type check passed.
- Task (ship): chat document previews now load on mobile, iPad and Android through Google Docs Viewer (iOS cannot scroll PDF iframes or run Office Online embeds); desktop keeps native PDF and Office Online embeds. Brief #97 in docs/UIUX.md.
- Task (ship): chat document viewer uses the standard media viewer chrome and previews PDF, Office (Word/Excel/PowerPoint), text and image files in place. Brief #96 in docs/UIUX.md.
- Task (ship): product page now places "Posts featuring this product" after the reviews section. Brief #95 in docs/UIUX.md.
- Task (ship): reordered shop categories clothing-first, removed Curve, made Lingerie a standalone category and added Holidays. Brief #94 in docs/UIUX.md.
- Every product card menu shows Community (friends' avatars and count) only when a mutual friend bought the product, hides it for friends-of-friends-only or failed lookups, refreshes all mounted card lookups on mount/open and after follow changes, and product_friends_bought no longer clears saved reads. Brief #90 in docs/UIUX.md.
- Earlier: product menu refreshes the Community row when opened and failed lookups retry. Brief #89 in docs/UIUX.md.
- Cleared display dock buttons now align with the engagement dock row's vertical centre; Playback sheet rows/speed/clear icons and the 3-dot Playback icon are rounder. Brief #88 in docs/UIUX.md.
- Product menu Visit store uses the profile page storefront icon; post video preview long-press opens Playback, the 3-dot and preview menus have no title, and cleared display pill shows pause/speed/mute. Brief #87 in docs/UIUX.md.
- Community purchases review text now keeps a right margin matching the follow button (description stays one truncated line), so nothing runs under the button. Brief #86 in docs/UIUX.md.
- Community purchases review rows now top-align the username with the avatar, shift the rating/title and description up with it, and drop mouse-hover underlines on usernames and reviews. Brief #85 in docs/UIUX.md.
- Explore active tabs now use the theme accent colour (`--accent` for light and dark) with white labels instead of the inverted black/white pill. Brief #84 in docs/UIUX.md.
- Product card stock/rating pills and the community purchase tray rating pill now have slightly shorter top and bottom edges (vertical padding 4px to 2px) with unchanged text size. Brief #83 in docs/UIUX.md.
- Community purchases review rows now show the rating pill and title under the username, with the description on its own line below; the star and description align to the username edge and the username, title and description keep one ~7px gap. Brief #82 in docs/UIUX.md.
- Product long-press menus now allow the first tap on the backdrop and actions. Brief #81 in docs/UIUX.md.
- Product long-press menus, navigation menus and dropdown lists now use the shared theme-aware top-bar glass. Brief #80 in docs/UIUX.md.
- Community purchases rows now place avatars beside usernames, show a single-star rating pill and one-line review link, and open the selected full review. Brief #79 in docs/UIUX.md.
- System popup surfaces share the Parrel top bar translucent glass, blur and border in light and dark themes. Brief #78 in docs/UIUX.md.
- Task (ship): restyle Community purchases to match the likes tray reference, with compact uppercase sections, profile rows and follow controls. Brief #77 in `docs/UIUX.md`.
- Task (ship): split Community purchases into Friends and Others; recommend only accounts followed by at least two mutual friends on profile and product trays; retain eligible followers the viewer has not followed back. Brief #76 in `docs/UIUX.md`.
- Task (ship): rename the followed-buyer menu row and tray to Community and preserve backdrop blur while the tray is open on touch devices. Brief #74 in `docs/UIUX.md`.
- Task (ship): align the stock text and rating star to the card detail text, and slightly enlarge both pills without changing row spacing. Brief #75 in `docs/UIUX.md`.
- Task (ship): align long-press previews by card position, remove the preview's accent outline and match its card surface; move followed-buyer avatars into the product menu after Copy link and open a responsive tray with friend names and reviews. Brief #73 in `docs/UIUX.md`.
- Task (ship): keep pill text aligned with detail rows while giving pill edges a small gap from the card edge and tightening their horizontal text padding. Brief #72 in `docs/UIUX.md`.
- Task (ship): use one rounded five-point star shape for product cards, shared ratings, product reviews and dashboard review rows. Brief #71 in `docs/UIUX.md`.
- Task (ship): make desktop thumbnails taller with a non-shrinking 3:4 portrait ratio; keep the phone thumbnail ratio and desktop grid unchanged. Brief #70 in `docs/UIUX.md`.
- Task (ship): shift the mobile stock/rating pill row left by its inner text inset so the first pill text aligns with title and price. Brief #69 in `docs/UIUX.md`.
- Task (ship): restore the 0.85-ratio thumbnail height at desktop widths while leaving the desktop grid and card spacing unchanged. Brief #68 in `docs/UIUX.md`.
- Task (ship): size phone stock/rating pills to their text while slightly increasing text and horizontal padding; reduce title/pill and pill/price gaps and avatar bottom padding, preserving thumbnail/title and price/avatar spacing. Brief #67 in `docs/UIUX.md`.
- Task (ship): remove the product thumbnail pagination dots at every viewport while keeping photo swipe navigation. Brief #66 in `docs/UIUX.md`.
- Task (ship): desktop product names and prices now have a consistent 12px inset from the card edges; phone spacing is unchanged. Brief #65 in `docs/UIUX.md`.
- Task (ship): keep the phone stock/rating pills on one line with responsive sizing, translucent lightly blurred surfaces and tighter corners; halve the mobile detail inset and tighten row spacing. Brief #64 in `docs/UIUX.md`.
- Task (ship): desktop product cards now show only the title and selling price with any discount percent; card detail text aligns with the thumbnail edge, while mobile details remain intact. Brief #63 in `docs/UIUX.md`.
- Task (ship): product card and thumbnail corners now match the Deals row's 16px radius; stock and rating labels use compact glass pills, with red low-stock text and a softly rounded star. Brief #62 in `docs/UIUX.md`.
- Task (ship): restore compact desktop product cards to auto-filled 200px columns with 16px gaps and square desktop thumbnails; retain the phone masonry layout and taller thumbnail. Brief #61 in `docs/UIUX.md`.
- Task (ship): touch product long-press preview matches the supplied mobile reference: dark lifted card with prominent price, blurred backdrop and right-aligned dark rounded action menu. Brief #44 in `docs/UIUX.md`.
- Task (ship): captions and attached chat media share a roomier rounded bubble; story image/video uploads open the existing media editor before upload; chat media/file viewers render above the app bar from the document layer. Brief #42 in `docs/UIUX.md`.
- Task (ship): product card outer edge and taller 0.85-ratio photo use the reference-matched 24px corner radius. Brief #59 in `docs/UIUX.md`.
- Task (ship): product card selling price is slightly larger than title, percentage uses about two-thirds the font size, and long names truncate with an ellipsis. Brief #60 in `docs/UIUX.md`.
- Task (ship): import page has an Import history tab for past CSV jobs with bulk publish, drafts and delete (legacy jobs infer products by creation window); imports now save option groups, link products through `import_rows`, and the product page shows a Material & fit block and a size chart from imported tags/size guide. Briefs #38 and #39 in `docs/UIUX.md`.
- Task (ship): bulk selection bar on `/dashboard/products` keeps the selection after an action and has an Undo button that restores the last publish, drafts, category, price, stock or delete (deleted products and variations are restored); import column mapping shows Category and the success note only asks for missing category/image. Brief #35 in `docs/UIUX.md`.
- Task (ship): mobile portrait action bars stay in their natural spots and stick for the whole page: product bar in the buy box (below stock, above delivery cards) pins with fixed under `--topbar-h` on scroll with a height placeholder; cart checkout row sits below the items before recommendations and checkout place-order row below the order summary, both CSS-sticky; all three share the glass band with label + tabular price and house `ui-btn`/`ui-btn-ghost` pills. Brief #34 in `docs/UIUX.md`.
- Narrow-phone safeguard: product bar wraps buttons under the price (`min-w-[6rem]` price block) and all bar labels are `whitespace-nowrap`, so 320px and the added state never overflow or split a label.
- Desktop restored: the product buy row is back to its original two side-by-side buttons (outline Add to cart, black Buy now) in the buy box; the navy price bar is gone on desktop, and cart/checkout desktop summary cards are untouched. Brief #36 in `docs/UIUX.md`.
- Skeletons synced: product, cart and checkout loading screens render the in-flow action rows (portrait glass bar or desktop buttons, cart/checkout summary bars) with the same responsive classes; stale fixed bottom bars removed. Brief #37 in `docs/UIUX.md`.
- Task (ship): product cards lead with the product cover (first uploaded image), then swipe through ordered variation photos; variations repeating the cover are skipped and the first variation leads only when there is no cover (`productCardSlides` in `src/lib/format.ts`). Brief #33 in `docs/UIUX.md`.
- Task (ship): universal single-tap outside popup dismissal (`useOutsideDismiss` swallows outside clicks on touch/mouse and closes on `pointerup` for touch so iOS non-clickable areas collapse in 1 tap; applied to `ProductMenu`, `Navbar`, `dashboard/products`), plus tappable lifted product preview in `ActionOverlay` (`onPreviewClick` opens `/product/[id]`). Brief #31 in `docs/UIUX.md`.
- Verified: `npx tsc --noEmit` ✓.
- Product long-press preview keeps its rounded product thumbnail and now uses reference-sized title/store/price styling with a dedicated dark action panel; other long-press overlays retain the shared menu design.
- Changed: `src/features/shop/ProductCard.tsx`, `src/features/shop/ProductMenu.tsx`, `src/components/ui/ActionOverlay.tsx`, `docs/UIUX.md` (brief #44).
- Product card edge and taller 0.85-ratio photo share 28px corners; skeleton untouched.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #58).
- Reference's rounded card/photo corners measure approximately 24px; matching radius applied to both, taller photo retained.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #59).
- Product card selling price is slightly larger than title, discount pill uses a smaller proportional type size, and long titles truncate on one line.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #60).
- Product title scale restored; selling price and adjacent percentage now match its responsive size/height.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #56).

## Current state
- Task (build): introduced the first structured Fit measurement foundation: versioned customer body profile API/UI, seller per-variant garment measurements, product fit metadata and draft category protocols. Briefs #101–102 in docs/UIUX.md; migration 145.
- Real-time chat message and delete sync working instantaneously on both ends without page refresh
- PeerHidden + Visible memoization ensures immediate visual removal
- 5-second undo timer preserved for user control

## Bug fix: group media chat bubble individual media deletion
- **Root cause**: `removeAttachment` delayed DB writes by 5s without persisting pending `"everyone"` keys locally or flushing reliably on navigation/reload (`keepalive`), silently ignored RLS/0-row `messages` updates before clearing `hiddenAtt`, missed `"att"` realtime sync, captured `user = null` in `loadOlder`, and routed `FileViewer`/`SharedHistory` deletes to whole-message deletion.
- **Fix**: Added `POST /api/chat/attachment` (`requireUser` + `serviceClient`), pure helpers + unit tests (`src/lib/chatAttachments.ts`, `src/lib/chatAttachments.test.ts`), local pending persistence + `keepalive`/navigation flush + `"att"` realtime broadcast + `loadOlder` `user` dep + `fetchActiveChats` filtering in `src/app/chat/page.tsx`, and individual item deletion in `src/features/chat/SharedHistory.tsx`. Brief #30 in `docs/UIUX.md`.

## Current state
- Task (build): introduced the first structured Fit measurement foundation: versioned customer body profile API/UI, seller per-variant garment measurements, product fit metadata and draft category protocols. Briefs #101–102 in docs/UIUX.md; migration 145.
- **Updated**: Purchase and checkout rows use sticky glass styling only on touch portrait viewports through 1024px; desktop and landscape keep normal flow
- Product action bar uses square outer edges with pill buttons to match the supplied mobile reference


## Task: portrait-only sticky purchase and checkout rows
- Scoped the product, cart and checkout action bands to portrait touch devices through 1024px; desktop and landscape rows stay in normal flow.
- Product bar outer corners are square; button shapes and all actions remain the same.
- Changed: `src/app/product/[id]/page.tsx`, `src/app/cart/page.tsx`, `src/app/checkout/page.tsx`, `src/app/globals.css`, `docs/UIUX.md`, `docs/VIEWOPT.md`.

## Previous work
- Task (ship): "Recently viewed" on the product details page now sits after "Reviews"; brief #93 in `docs/UIUX.md`.
- Changed: `src/app/product/[id]/page.tsx`, `docs/UIUX.md`, `WORKLOG.md`.
- Task (ship): store owners control the order of product variations (`sort_order` + up/down in the product form); shoppers see that order on the product page, card photo swipe and add-to-cart pick.
- Changed: `supabase/migrations/137_variant_order.sql`, `src/features/shop/ProductForm.tsx`, `src/features/shop/ProductCard.tsx`, `src/features/shop/ProductMenu.tsx`, `src/app/product/[id]/page.tsx`, `src/lib/posts.ts`, `docs/UIUX.md`.
- Hardened: variation inserts without an explicit position get the next position via a DB trigger (138), so every creation path keeps the owner's order.
- Fixed: home, explore, store, related and cart-suggestion product queries now select `sort_order`, so the saved order reaches the cards.
- Task (ship): buy, checkout and place-order rows stick under the top bar with the shop tab row's glass look; product row keeps its spot in the buy box, cart and checkout rows move from the bottom bar while scrolling.
- Changed: `src/app/product/[id]/page.tsx`, `src/app/cart/page.tsx`, `src/app/checkout/page.tsx`, `docs/VIEWOPT.md`; brief #28 in `docs/UIUX.md`.
- Task (ship): all toast texts on one line in every view (button labels too, no wrap at any width).
- Changed: `src/components/ui/Toast.tsx` + `src/components/ui/UndoBar.tsx` (nowrap + truncate on message and action button; removed md re-wrap).
- Task (ship): action overlay closes on single background tap (not double tap).
- Changed: `src/components/ui/ActionOverlay.tsx` (removed pressedInside check, background click now closes immediately).
- Verified: `npx tsc --noEmit` ✓.
- Task (ship): "Add product" buttons stay on one line in every view (whitespace-nowrap on both dashboard pills); brief #29 in `docs/UIUX.md`.
- Changed: `src/app/dashboard/page.tsx`, `src/app/dashboard/products/page.tsx`, `docs/UIUX.md`.
- Task (ship): product grids show 3 cards per row from 640px (2 below) and center their md auto-fit columns when another card won't fit; brief #92 in `docs/UIUX.md`.
- Changed: `src/features/shop/ProductGrid.tsx`, `docs/UIUX.md`, `WORKLOG.md`.

## Architecture contract (every change)
- Server-only code and secrets live in `src/lib/server`; never import them from client code.
- Auth: `requireUser`/`requireAdmin` for cookie routes, `requireBearerUser` for bearer routes; privileged DB only through the memoized `serviceClient()`.
- Supabase: `supabase/client` in the browser, `supabase/server` for SSR; no ad-hoc clients.
- Outbound HTTP: `safeFetch` for user URLs; push endpoints only via `pushEndpoint`; every external call has a timeout.
- Money: SQL RPC state transitions, idempotent, append-only ledger; record failure, never fake success.
- Errors: detail server-side, generic response to the caller.
- Add a boundary only for a real independent failure mode; no speculative layers.
- New logic gets a test; before commit run typecheck, tests and build; lint touched files.
- Never edit `.env*` or print secrets. `.eslint-report.json` is generated; never commit.

## UI/UX contract (every feature)
- Before coding, write the six-line design brief in `docs/UIUX.md`; follow its house system, states, interaction, a11y, copy and definition-of-done checklist.
- UI changes also follow `docs/VIEWOPT.md` (safe areas, breakpoints, keyboard, skeletons).

## Remaining
- Full lint cleanup: 1014 pre-existing errors (674 `any`, 91 unused, 70 set-state-in-effect, 64 `<img>`, React 19 warnings). Separate effort; do not mix with behavior changes.
- Ship: product card thumbnail bottom edge radius reduced to match the top edge (472e4f3, pushed to main)
- Storage helpers are unit-tested; real Safari private mode and blocked cookies still unverified.
- Large pages are extraction candidates: showcase 3673 lines, chat 1636, PostCard 1175.
- Refund idempotency is a status pre-check, not atomic; push allowlist excludes self-hosted services.

## History
- Server-only guards on the modules that read secrets; authz re-checked as a signed-in user (no self-admin, no direct order or quota writes).
- Anon lockout (`136`): signed-out roles lost all table writes and internal function calls; seller direct order update policy and guest order rules removed. Admin security check now lists only `get_site_notice`, `is_admin`, `track_view`.
- Hardening: push SSRF allowlist, real payout failure, refund pre-check, centralized bearer auth, Paystack timeout, cached service client, a11y fixes.
- Earlier: shared utilities, error boundaries, shared types, stable keys, centralized phone check.
- Parrel Fit: migration 142 adds consent-gated `fit_profiles`, owner-only `saved_outfits`, and `fit_purchased_items()`/`fit_purchased_wardrobe()` RPCs; `ProductFitTray` adds variant/mannequin/fit-check tab with chart sizing + optional authenticated AI fit check (`/api/fit/check` with `ai_use` quota and 20s timeout), add/buy and add/create outfit actions; edit profile embeds `MeasurementProfile`; `/profile/outfits` (`OutfitStudio`) builds outfits from category-filtered saved + auto-saved purchased items with sold-out and already-purchased review controls; cart has Items/Outfits tabs with sold-out tags/exclusion notice and shared selection; checkout filters unavailable lines with notice and prunes outfits after orders. No new dependencies; UI brief #98 in `docs/UIUX.md`.
- Parrel Fit revision: migration 143 adds a mutual-friend select policy/index on `saved_outfits`; own profile banner Outfits pill opens `/profile/outfits` (Create outfit button beside Manage store removed) and friends' banner reveals their saved outfits via `ProfileOutfits`; Measurement profile moved to `/profile/edit/measurements` behind an Edit profile card with expanded professional measurement set, sticky mannequin sidebar, accurate slider ticks and −/+ controls (links in tray go to `/profile/edit`); product tray rebuilt with compact Options tray, tall Fit check tray (recommended size card under pill tabs, mannequin below with no tone swatches, store chart removed, outfit actions only there) and AI try-on pill tab, variant thumb/name beside pills, and token-based light/dark styling; outfit wardrobe is now squircle thumbnails with price and adjacent Purchased tags plus sold-out badge. No new dependencies; UI brief #99 in `docs/UIUX.md`.

- Fit check moved from the cart tray to the product page (full-screen tray). Cart has Items/Outfits tabs on top; outfit units are not repeated under Items. Mannequin tone picker removed. Measurement profile renamed Avatar.
- Avatar page has The Mirror (look) and The Tailor (measurements) with a three.js body built from measurements (migration 144). The fit tray uses it.
- Outfits page: wardrobe tabs by clothing type (from product titles), 3D avatar stage, two columns on desktop. Cart outfit thumbnails use the 3D avatar.
- Task (ship): optimized "Add to cart" tray design to match high-fidelity system design; responsive for mobile, desktop and iPad; fixed non-functional "Add to cart" button by cleaning up duplicated action bar code and removing debug overlays. Brief #100 in docs/UIUX.md.

- Task (ship): responsive desktop navigation and product browsing — desktop sidebar auto-hides after 3 seconds and reappears on hover, with touch/tablet and mobile navigation preserved; shop/explore content uses more available width and product cards use larger responsive columns. Fit-check copy now calls uncalibrated results “Size comparison only”; dummy garment measurements alone do not enable recommendations. PR #2 awaits CI validation.

- Task (ship): Fit check uncalibrated UX (brief #108) — `needs_calibration` now shows "Size comparison only" with a single comparison note and neutral "Comparison only" size badges instead of repeated "Could not assess"/"Not calibrated" labels (those remain for real missing data and calibrated rules); friendlier engine explanation; non-blocking "Check your saved measurements" amber warning when saved waist is larger than saved hip with link to `/profile/measurements`.
- Task (ship): Parrel Fit test seed — `supabase/seed/dummy_fit_measurements.sql` adds clearly marked dummy garment measurements to up to 8 existing published women/men products (one per garment type per shop category), writes both variant `fit_measurements` and the name-keyed backup, sets fit metadata, and includes a rollback block. Test-only; do not turn into a migration.
- Task (ship): Parrel Fit sex/body-type profile and gradual prompting (patch 147) — optional body sex (`female`/`male`) in `fit_profiles.details.body_info` with three conventional build options per sex (female: Slim/Curvy/Plus size; male: Slim/Athletic/Plus size), sex-aware Bust/Chest labels, partial bodyInfo updates, optional onboarding step 2 (fit preference, sex, bust/chest, waist, hip), fit check limited to women/men products with garment-only missing-measurement prompts and an unset-sex question, and a 14-day-snoozed cart fit reminder. Docs: `docs/fit-measurement-api-v1.md`, `PATCH_NOTES_147.md`, UIUX briefs #105–#107. No new migration; still apply migration 146 and run `npm run deploy`.
- Task (ship): Parrel Fit assessment layer — explicit body↔garment mapping, rule registry (empty `0-uncalibrated` library; draft/tailor-reviewed/pilot-validated levels; category + intended fit + preference + style matching), engine v1.1 with asymmetric interval penalties, critical constraints, garment-only dimensions, confidence rubric and alternatives; `/api/v1/fit/assess` now honours consent, published status, intended fit, material and style; new `/api/v1/fit/evaluate` and `/api/v1/fit/feedback` endpoints; migration 146 adds `oversized` preference and RLS `fit_feedback`; profile/seller/fit-result UI updated (briefs #103/#104). Docs: `docs/fit-measurement-api-v1.md`, `PATCH_NOTES_146.md`. Before deploying, apply migration 146 in Supabase; rule sets remain intentionally empty until tailor review and physical validation.
- Task (ship): upgraded 3D avatar with realistic anthropometric proportions (neck, underbust, tapered limbs) and a dynamic physics/draping engine that simulates breathing sways and fabric volume changes on tops and bottoms.
- Task (/ship): removed fit check logic and buttons from product page, removed avatar button/page/measurements page, removed outfit page but kept outfit button on profile banner. Type check passed.
- Task (/ship): deleted outfit page (kept button non-functional), removed avatar card from profile edit page. Type check passed.
- Task (ship): chat document previews now load on mobile, iPad and Android through Google Docs Viewer (iOS cannot scroll PDF iframes or run Office Online embeds); desktop keeps native PDF and Office Online embeds. Brief #97 in docs/UIUX.md.
- Task (ship): chat document viewer uses the standard media viewer chrome and previews PDF, Office (Word/Excel/PowerPoint), text and image files in place. Brief #96 in docs/UIUX.md.
- Task (ship): product page now places "Posts featuring this product" after the reviews section. Brief #95 in docs/UIUX.md.
- Task (ship): reordered shop categories clothing-first, removed Curve, made Lingerie a standalone category and added Holidays. Brief #94 in docs/UIUX.md.
- Every product card menu shows Community (friends' avatars and count) only when a mutual friend bought the product, hides it for friends-of-friends-only or failed lookups, refreshes all mounted card lookups on mount/open and after follow changes, and product_friends_bought no longer clears saved reads. Brief #90 in docs/UIUX.md.
- Earlier: product menu refreshes the Community row when opened and failed lookups retry. Brief #89 in docs/UIUX.md.
- Cleared display dock buttons now align with the engagement dock row's vertical centre; Playback sheet rows/speed/clear icons and the 3-dot Playback icon are rounder. Brief #88 in docs/UIUX.md.
- Product menu Visit store uses the profile page storefront icon; post video preview long-press opens Playback, the 3-dot and preview menus have no title, and cleared display pill shows pause/speed/mute. Brief #87 in docs/UIUX.md.
- Community purchases review text now keeps a right margin matching the follow button (description stays one truncated line), so nothing runs under the button. Brief #86 in docs/UIUX.md.
- Community purchases review rows now top-align the username with the avatar, shift the rating/title and description up with it, and drop mouse-hover underlines on usernames and reviews. Brief #85 in docs/UIUX.md.
- Explore active tabs now use the theme accent colour (`--accent` for light and dark) with white labels instead of the inverted black/white pill. Brief #84 in docs/UIUX.md.
- Product card stock/rating pills and the community purchase tray rating pill now have slightly shorter top and bottom edges (vertical padding 4px to 2px) with unchanged text size. Brief #83 in docs/UIUX.md.
- Community purchases review rows now show the rating pill and title under the username, with the description on its own line below; the star and description align to the username edge and the username, title and description keep one ~7px gap. Brief #82 in docs/UIUX.md.
- Product long-press menus now allow the first tap on the backdrop and actions. Brief #81 in docs/UIUX.md.
- Product long-press menus, navigation menus and dropdown lists now use the shared theme-aware top-bar glass. Brief #80 in docs/UIUX.md.
- Community purchases rows now place avatars beside usernames, show a single-star rating pill and one-line review link, and open the selected full review. Brief #79 in docs/UIUX.md.
- System popup surfaces share the Parrel top bar translucent glass, blur and border in light and dark themes. Brief #78 in docs/UIUX.md.
- Task (ship): restyle Community purchases to match the likes tray reference, with compact uppercase sections, profile rows and follow controls. Brief #77 in `docs/UIUX.md`.
- Task (ship): split Community purchases into Friends and Others; recommend only accounts followed by at least two mutual friends on profile and product trays; retain eligible followers the viewer has not followed back. Brief #76 in `docs/UIUX.md`.
- Task (ship): rename the followed-buyer menu row and tray to Community and preserve backdrop blur while the tray is open on touch devices. Brief #74 in `docs/UIUX.md`.
- Task (ship): align the stock text and rating star to the card detail text, and slightly enlarge both pills without changing row spacing. Brief #75 in `docs/UIUX.md`.
- Task (ship): align long-press previews by card position, remove the preview's accent outline and match its card surface; move followed-buyer avatars into the product menu after Copy link and open a responsive tray with friend names and reviews. Brief #73 in `docs/UIUX.md`.
- Task (ship): keep pill text aligned with detail rows while giving pill edges a small gap from the card edge and tightening their horizontal text padding. Brief #72 in `docs/UIUX.md`.
- Task (ship): use one rounded five-point star shape for product cards, shared ratings, product reviews and dashboard review rows. Brief #71 in `docs/UIUX.md`.
- Task (ship): make desktop thumbnails taller with a non-shrinking 3:4 portrait ratio; keep the phone thumbnail ratio and desktop grid unchanged. Brief #70 in `docs/UIUX.md`.
- Task (ship): shift the mobile stock/rating pill row left by its inner text inset so the first pill text aligns with title and price. Brief #69 in `docs/UIUX.md`.
- Task (ship): restore the 0.85-ratio thumbnail height at desktop widths while leaving the desktop grid and card spacing unchanged. Brief #68 in `docs/UIUX.md`.
- Task (ship): size phone stock/rating pills to their text while slightly increasing text and horizontal padding; reduce title/pill and pill/price gaps and avatar bottom padding, preserving thumbnail/title and price/avatar spacing. Brief #67 in `docs/UIUX.md`.
- Task (ship): remove the product thumbnail pagination dots at every viewport while keeping photo swipe navigation. Brief #66 in `docs/UIUX.md`.
- Task (ship): desktop product names and prices now have a consistent 12px inset from the card edges; phone spacing is unchanged. Brief #65 in `docs/UIUX.md`.
- Task (ship): keep the phone stock/rating pills on one line with responsive sizing, translucent lightly blurred surfaces and tighter corners; halve the mobile detail inset and tighten row spacing. Brief #64 in `docs/UIUX.md`.
- Task (ship): desktop product cards now show only the title and selling price with any discount percent; card detail text aligns with the thumbnail edge, while mobile details remain intact. Brief #63 in `docs/UIUX.md`.
- Task (ship): product card and thumbnail corners now match the Deals row's 16px radius; stock and rating labels use compact glass pills, with red low-stock text and a softly rounded star. Brief #62 in `docs/UIUX.md`.
- Task (ship): restore compact desktop product cards to auto-filled 200px columns with 16px gaps and square desktop thumbnails; retain the phone masonry layout and taller thumbnail. Brief #61 in `docs/UIUX.md`.
- Task (ship): touch product long-press preview matches the supplied mobile reference: dark lifted card with prominent price, blurred backdrop and right-aligned dark rounded action menu. Brief #44 in `docs/UIUX.md`.
- Task (ship): captions and attached chat media share a roomier rounded bubble; story image/video uploads open the existing media editor before upload; chat media/file viewers render above the app bar from the document layer. Brief #42 in `docs/UIUX.md`.
- Task (ship): product card outer edge and taller 0.85-ratio photo use the reference-matched 24px corner radius. Brief #59 in `docs/UIUX.md`.
- Task (ship): product card selling price is slightly larger than title, percentage uses about two-thirds the font size, and long names truncate with an ellipsis. Brief #60 in `docs/UIUX.md`.
- Task (ship): import page has an Import history tab for past CSV jobs with bulk publish, drafts and delete (legacy jobs infer products by creation window); imports now save option groups, link products through `import_rows`, and the product page shows a Material & fit block and a size chart from imported tags/size guide. Briefs #38 and #39 in `docs/UIUX.md`.
- Task (ship): bulk selection bar on `/dashboard/products` keeps the selection after an action and has an Undo button that restores the last publish, drafts, category, price, stock or delete (deleted products and variations are restored); import column mapping shows Category and the success note only asks for missing category/image. Brief #35 in `docs/UIUX.md`.
- Task (ship): mobile portrait action bars stay in their natural spots and stick for the whole page: product bar in the buy box (below stock, above delivery cards) pins with fixed under `--topbar-h` on scroll with a height placeholder; cart checkout row sits below the items before recommendations and checkout place-order row below the order summary, both CSS-sticky; all three share the glass band with label + tabular price and house `ui-btn`/`ui-btn-ghost` pills. Brief #34 in `docs/UIUX.md`.
- Narrow-phone safeguard: product bar wraps buttons under the price (`min-w-[6rem]` price block) and all bar labels are `whitespace-nowrap`, so 320px and the added state never overflow or split a label.
- Desktop restored: the product buy row is back to its original two side-by-side buttons (outline Add to cart, black Buy now) in the buy box; the navy price bar is gone on desktop, and cart/checkout desktop summary cards are untouched. Brief #36 in `docs/UIUX.md`.
- Skeletons synced: product, cart and checkout loading screens render the in-flow action rows (portrait glass bar or desktop buttons, cart/checkout summary bars) with the same responsive classes; stale fixed bottom bars removed. Brief #37 in `docs/UIUX.md`.
- Task (ship): product cards lead with the product cover (first uploaded image), then swipe through ordered variation photos; variations repeating the cover are skipped and the first variation leads only when there is no cover (`productCardSlides` in `src/lib/format.ts`). Brief #33 in `docs/UIUX.md`.
- Task (ship): universal single-tap outside popup dismissal (`useOutsideDismiss` swallows outside clicks on touch/mouse and closes on `pointerup` for touch so iOS non-clickable areas collapse in 1 tap; applied to `ProductMenu`, `Navbar`, `dashboard/products`), plus tappable lifted product preview in `ActionOverlay` (`onPreviewClick` opens `/product/[id]`). Brief #31 in `docs/UIUX.md`.
- Verified: `npx tsc --noEmit` ✓.
- Product long-press preview keeps its rounded product thumbnail and now uses reference-sized title/store/price styling with a dedicated dark action panel; other long-press overlays retain the shared menu design.
- Changed: `src/features/shop/ProductCard.tsx`, `src/features/shop/ProductMenu.tsx`, `src/components/ui/ActionOverlay.tsx`, `docs/UIUX.md` (brief #44).
- Product card edge and taller 0.85-ratio photo share 28px corners; skeleton untouched.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #58).
- Reference's rounded card/photo corners measure approximately 24px; matching radius applied to both, taller photo retained.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #59).
- Product card selling price is slightly larger than title, discount pill uses a smaller proportional type size, and long titles truncate on one line.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #60).
- Product title scale restored; selling price and adjacent percentage now match its responsive size/height.
- Changed: `src/features/shop/ProductCard.tsx`, `docs/UIUX.md` (brief #56).

## Current state
- Task (build): introduced the first structured Fit measurement foundation: versioned customer body profile API/UI, seller per-variant garment measurements, product fit metadata and draft category protocols. Briefs #101–102 in docs/UIUX.md; migration 145.
- Real-time chat message and delete sync working instantaneously on both ends without page refresh
- PeerHidden + Visible memoization ensures immediate visual removal
- 5-second undo timer preserved for user control

## Bug fix: group media chat bubble individual media deletion
- **Root cause**: `removeAttachment` delayed DB writes by 5s without persisting pending `"everyone"` keys locally or flushing reliably on navigation/reload (`keepalive`), silently ignored RLS/0-row `messages` updates before clearing `hiddenAtt`, missed `"att"` realtime sync, captured `user = null` in `loadOlder`, and routed `FileViewer`/`SharedHistory` deletes to whole-message deletion.
- **Fix**: Added `POST /api/chat/attachment` (`requireUser` + `serviceClient`), pure helpers + unit tests (`src/lib/chatAttachments.ts`, `src/lib/chatAttachments.test.ts`), local pending persistence + `keepalive`/navigation flush + `"att"` realtime broadcast + `loadOlder` `user` dep + `fetchActiveChats` filtering in `src/app/chat/page.tsx`, and individual item deletion in `src/features/chat/SharedHistory.tsx`. Brief #30 in `docs/UIUX.md`.

## Current state
- Task (build): introduced the first structured Fit measurement foundation: versioned customer body profile API/UI, seller per-variant garment measurements, product fit metadata and draft category protocols. Briefs #101–102 in docs/UIUX.md; migration 145.
- **Updated**: Purchase and checkout rows use sticky glass styling only on touch portrait viewports through 1024px; desktop and landscape keep normal flow
- Product action bar uses square outer edges with pill buttons to match the supplied mobile reference


## Task: portrait-only sticky purchase and checkout rows
- Scoped the product, cart and checkout action bands to portrait touch devices through 1024px; desktop and landscape rows stay in normal flow.
- Product bar outer corners are square; button shapes and all actions remain the same.
- Changed: `src/app/product/[id]/page.tsx`, `src/app/cart/page.tsx`, `src/app/checkout/page.tsx`, `src/app/globals.css`, `docs/UIUX.md`, `docs/VIEWOPT.md`.

## Previous work
- Task (ship): "Recently viewed" on the product details page now sits after "Reviews"; brief #93 in `docs/UIUX.md`.
- Changed: `src/app/product/[id]/page.tsx`, `docs/UIUX.md`, `WORKLOG.md`.
- Task (ship): store owners control the order of product variations (`sort_order` + up/down in the product form); shoppers see that order on the product page, card photo swipe and add-to-cart pick.
- Changed: `supabase/migrations/137_variant_order.sql`, `src/features/shop/ProductForm.tsx`, `src/features/shop/ProductCard.tsx`, `src/features/shop/ProductMenu.tsx`, `src/app/product/[id]/page.tsx`, `src/lib/posts.ts`, `docs/UIUX.md`.
- Hardened: variation inserts without an explicit position get the next position via a DB trigger (138), so every creation path keeps the owner's order.
- Fixed: home, explore, store, related and cart-suggestion product queries now select `sort_order`, so the saved order reaches the cards.
- Task (ship): buy, checkout and place-order rows stick under the top bar with the shop tab row's glass look; product row keeps its spot in the buy box, cart and checkout rows move from the bottom bar while scrolling.
- Changed: `src/app/product/[id]/page.tsx`, `src/app/cart/page.tsx`, `src/app/checkout/page.tsx`, `docs/VIEWOPT.md`; brief #28 in `docs/UIUX.md`.
- Task (ship): all toast texts on one line in every view (button labels too, no wrap at any width).
- Changed: `src/components/ui/Toast.tsx` + `src/components/ui/UndoBar.tsx` (nowrap + truncate on message and action button; removed md re-wrap).
- Task (ship): action overlay closes on single background tap (not double tap).
- Changed: `src/components/ui/ActionOverlay.tsx` (removed pressedInside check, background click now closes immediately).
- Verified: `npx tsc --noEmit` ✓.
- Task (ship): "Add product" buttons stay on one line in every view (whitespace-nowrap on both dashboard pills); brief #29 in `docs/UIUX.md`.
- Changed: `src/app/dashboard/page.tsx`, `src/app/dashboard/products/page.tsx`, `docs/UIUX.md`.
- Task (ship): product grids show 3 cards per row from 640px (2 below) and center their md auto-fit columns when another card won't fit; brief #92 in `docs/UIUX.md`.
- Changed: `src/features/shop/ProductGrid.tsx`, `docs/UIUX.md`, `WORKLOG.md`.

## Architecture contract (every change)
- Server-only code and secrets live in `src/lib/server`; never import them from client code.
- Auth: `requireUser`/`requireAdmin` for cookie routes, `requireBearerUser` for bearer routes; privileged DB only through the memoized `serviceClient()`.
- Supabase: `supabase/client` in the browser, `supabase/server` for SSR; no ad-hoc clients.
- Outbound HTTP: `safeFetch` for user URLs; push endpoints only via `pushEndpoint`; every external call has a timeout.
- Money: SQL RPC state transitions, idempotent, append-only ledger; record failure, never fake success.
- Errors: detail server-side, generic response to the caller.
- Add a boundary only for a real independent failure mode; no speculative layers.
- New logic gets a test; before commit run typecheck, tests and build; lint touched files.
- Never edit `.env*` or print secrets. `.eslint-report.json` is generated; never commit.

## UI/UX contract (every feature)
- Before coding, write the six-line design brief in `docs/UIUX.md`; follow its house system, states, interaction, a11y, copy and definition-of-done checklist.
- UI changes also follow `docs/VIEWOPT.md` (safe areas, breakpoints, keyboard, skeletons).

## Remaining
- Full lint cleanup: 1014 pre-existing errors (674 `any`, 91 unused, 70 set-state-in-effect, 64 `<img>`, React 19 warnings). Separate effort; do not mix with behavior changes.
- Ship: product card thumbnail bottom edge radius reduced to match the top edge (472e4f3, pushed to main)
- Storage helpers are unit-tested; real Safari private mode and blocked cookies still unverified.
- Large pages are extraction candidates: showcase 3673 lines, chat 1636, PostCard 1175.
- Refund idempotency is a status pre-check, not atomic; push allowlist excludes self-hosted services.

## History
- Server-only guards on the modules that read secrets; authz re-checked as a signed-in user (no self-admin, no direct order or quota writes).
- Anon lockout (`136`): signed-out roles lost all table writes and internal function calls; seller direct order update policy and guest order rules removed. Admin security check now lists only `get_site_notice`, `is_admin`, `track_view`.
- Hardening: push SSRF allowlist, real payout failure, refund pre-check, centralized bearer auth, Paystack timeout, cached service client, a11y fixes.
- Earlier: shared utilities, error boundaries, shared types, stable keys, centralized phone check.
- Parrel Fit: migration 142 adds consent-gated `fit_profiles`, owner-only `saved_outfits`, and `fit_purchased_items()`/`fit_purchased_wardrobe()` RPCs; `ProductFitTray` adds variant/mannequin/fit-check tab with chart sizing + optional authenticated AI fit check (`/api/fit/check` with `ai_use` quota and 20s timeout), add/buy and add/create outfit actions; edit profile embeds `MeasurementProfile`; `/profile/outfits` (`OutfitStudio`) builds outfits from category-filtered saved + auto-saved purchased items with sold-out and already-purchased review controls; cart has Items/Outfits tabs with sold-out tags/exclusion notice and shared selection; checkout filters unavailable lines with notice and prunes outfits after orders. No new dependencies; UI brief #98 in `docs/UIUX.md`.
- Parrel Fit revision: migration 143 adds a mutual-friend select policy/index on `saved_outfits`; own profile banner Outfits pill opens `/profile/outfits` (Create outfit button beside Manage store removed) and friends' banner reveals their saved outfits via `ProfileOutfits`; Measurement profile moved to `/profile/edit/measurements` behind an Edit profile card with expanded professional measurement set, sticky mannequin sidebar, accurate slider ticks and −/+ controls (links in tray go to `/profile/edit`); product tray rebuilt with compact Options tray, tall Fit check tray (recommended size card under pill tabs, mannequin below with no tone swatches, store chart removed, outfit actions only there) and AI try-on pill tab, variant thumb/name beside pills, and token-based light/dark styling; outfit wardrobe is now squircle thumbnails with price and adjacent Purchased tags plus sold-out badge. No new dependencies; UI brief #99 in `docs/UIUX.md`.

- Fit check moved from the cart tray to the product page (full-screen tray). Cart has Items/Outfits tabs on top; outfit units are not repeated under Items. Mannequin tone picker removed. Measurement profile renamed Avatar.
- Avatar page has The Mirror (look) and The Tailor (measurements) with a three.js body built from measurements (migration 144). The fit tray uses it.
- Outfits page: wardrobe tabs by clothing type (from product titles), 3D avatar stage, two columns on desktop. Cart outfit thumbnails use the 3D avatar.
- Task (ship): optimized "Add to cart" tray design to match high-fidelity system design; responsive for mobile, desktop and iPad; fixed non-functional "Add to cart" button by cleaning up duplicated action bar code and removing debug overlays. Brief #100 in docs/UIUX.md.

- Task (ship): responsive desktop navigation and product browsing — desktop sidebar auto-hides after 3 seconds and reappears on hover, with touch/tablet and mobile navigation preserved; shop/explore content uses more available width and product cards use larger responsive columns. Fit-check copy now calls uncalibrated results “Size comparison only”; dummy garment measurements alone do not enable recommendations. PR #2 awaits CI validation.
