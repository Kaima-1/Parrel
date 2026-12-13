# Parrel worklog

Read at session start and after context compaction. Update after meaningful decisions. Short bullets; keep under 50 lines; delete stale entries.

## Current state
- Task: port the new-post options (location + 5 "More options" toggles) into the edit page, and give it a pinned bottom Done bar. All edit-only UI in `PostDetail.tsx` is gated on `editing` so the public post view is untouched.
- `src/app/create/page.tsx`: fixed the invalid `calc()` safe-area — Tailwind arbitrary values need `pb-[calc(env(safe-area-inset-bottom,0px)_+_0.85rem)]` (spaces as `_`), so the create-page bottom bar now actually lifts above the iOS home indicator.
- `src/features/feed/components/PostDetail.tsx`: added state for location + 5 options, load-init from the post row, extended `changed`/`save()` to persist all six fields; added the options card, location sheet, and a pinned bottom Done bar (same safe-area calc).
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
