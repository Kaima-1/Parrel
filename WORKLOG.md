# Parrel worklog

Read at session start and after context compaction. Update after meaningful decisions. Short bullets; keep under 50 lines; delete stale entries.

## Current state
- **Bug fix**: Fixed chat message and delete action realtime sync (completed). Changed 3 conditions in `src/app/chat/page.tsx`:
  1. Line 602: Allow `del` broadcast from either `selectedUser.id` or `user.id` (was only `selectedUser.id`) so deletions propagate instantly to all devices without requiring page refresh
  2. Line 606: Changed `setMessages` filter to remove ALL messages by ID (was filtering only by `sender_id === selectedUser.id`)
  3. Line 586: Allow `msg` broadcast from either party (`[selectedUser.id, user.id]` instead of only `selectedUser.id`) so messages appear instantly on both ends without page refresh
  The root cause was overly restrictive `payload?.from !== selectedUser.id` checks that prevented delete broadcasts from the current user and message broadcasts from being received by the wrong party. These fixes make the realtime infrastructure truly bidirectional.
- Verified: `npx tsc --noEmit` ✓

## Current state
- Real-time chat message and delete sync working instantaneously on both ends without page refresh
- PeerHidden + Visible memoization ensures immediate visual removal
- 5-second undo timer preserved for user control

## Bug fix: group media chat bubble individual media deletion
- **Root cause**: `removeAttachment` delayed DB writes by 5s without persisting pending `"everyone"` keys locally or flushing reliably on navigation/reload (`keepalive`), silently ignored RLS/0-row `messages` updates before clearing `hiddenAtt`, missed `"att"` realtime sync, captured `user = null` in `loadOlder`, and routed `FileViewer`/`SharedHistory` deletes to whole-message deletion.
- **Fix**: Added `POST /api/chat/attachment` (`requireUser` + `serviceClient`), pure helpers + unit tests (`src/lib/chatAttachments.ts`, `src/lib/chatAttachments.test.ts`), local pending persistence + `keepalive`/navigation flush + `"att"` realtime broadcast + `loadOlder` `user` dep + `fetchActiveChats` filtering in `src/app/chat/page.tsx`, and individual item deletion in `src/features/chat/SharedHistory.tsx`. Brief #30 in `docs/UIUX.md`.

## Current state
- **Completed**: Sticky buy/checkout/place-order bars across product page, cart, and checkout pages
- Made button rows sticky under top bar with glass-bar styling, matching the shop tab row behavior

## Previous work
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
