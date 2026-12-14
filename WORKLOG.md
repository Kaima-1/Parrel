# Parrel worklog

Read at session start and after context compaction. Update after meaningful decisions. Short bullets; keep under 50 lines; delete stale entries.

## Current state
- Task: product card long press — now uses `ActionOverlay` with a lifted product card preview, full-card `LongPressArea` squeeze + iOS switch tick support, CSS-gated desktop 3-dot button, and auth/modal persistence in `ProductMenu`.
- Task: chat message text size bumped 15px → 17px (WhatsApp reference) in `MessageBubble.tsx` (plain body, media caption, shared-post note) and `OutboxBubble.tsx` (voice-note label, captions). UIUX brief #25 added.
- Changed: `src/features/shop/ProductCard.tsx`, `src/features/shop/ProductMenu.tsx`, `docs/UIUX.md` (briefs #23, #25); `src/features/chat/MessageBubble.tsx`, `src/features/chat/OutboxBubble.tsx`.
- Bug fix: forwarded messages without a caption received the raw media URL as `content` (via `ShareModal`), so receivers rendered the link as bubble text under the media. Fixed in `src/app/chat/page.tsx` by passing only `forwardMsg.content || ""` as `text` — the URL stays in `attachments`.
- Verified: `npx tsc --noEmit` ✓.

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
- Storage helpers are unit-tested; real Safari private mode and blocked cookies still unverified.
- Large pages are extraction candidates: showcase 3673 lines, chat 1636, PostCard 1175.
- Refund idempotency is a status pre-check, not atomic; push allowlist excludes self-hosted services.

## History
- Server-only guards on the modules that read secrets; authz re-checked as a signed-in user (no self-admin, no direct order or quota writes).
- Anon lockout (`136`): signed-out roles lost all table writes and internal function calls; seller direct order update policy and guest order rules removed. Admin security check now lists only `get_site_notice`, `is_admin`, `track_view`.
- Hardening: push SSRF allowlist, real payout failure, refund pre-check, centralized bearer auth, Paystack timeout, cached service client, a11y fixes.
- Earlier: shared utilities, error boundaries, shared types, stable keys, centralized phone check.
