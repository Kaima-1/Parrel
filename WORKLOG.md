# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current state
- Enterprise hardening pass complete; no active tasks.
- Goal: enterprise-level architecture; shared utilities centralized, typed, tested and lint-clean.
- Verified: `npx tsc --noEmit` ✓; 103/103 tests ✓; `npm run build` ✓; touched files lint-clean except pre-existing `any` and React rules.

## This pass (2026-12-12)
- Push SSRF: the server only accepts known browser push-service hosts (`src/lib/server/pushEndpoint.ts`), caps key sizes in `/api/push/subscribe`, and re-checks stored endpoints before every send.
- Money: live-mode payouts without Paystack keys now fail instead of recording a fake success; the refund endpoint is idempotent for processed orders; Paystack calls time out after 15s.
- Auth: `requireBearerUser()` centralizes bearer-token auth; `withTokenClient` now uses the server Supabase client; the AI helper requires a store and clamps its daily quota to 1–100.
- Reliability: cached service-role client; health and bank routes no longer leak provider errors; the bank list is cached for 24h.
- Frontend: seek bars expose live `aria-valuenow`/`aria-valuetext`; mention suggestions have `aria-selected`; RichCaption no longer mutates a shared regex; confirm and voice callbacks no longer close over stale values.

## Completed earlier
- Shared utilities: share API, one-item joins, media type, text clipping, JSON storage, price formatting.
- Error boundaries: root, global, dashboard panes, checkout.
- Types: shared UI/entity types; ref writes moved out of render; stable list keys.
- Sweep: chat phone check centralized; lint ignores for build dirs and logs.

## Remaining
- Full lint cleanup: 1014 pre-existing errors (674 explicit `any`, 91 unused vars, 70 set-state-in-effect, 64 `<img>`, React 19 rule warnings). Separate effort; do not mix with behavior changes.
- Storage helpers are unit-tested for missing, broken and full storage; still unverified on real Safari private mode or blocked cookies.
- Large pages (showcase 3673 lines, chat 1636, PostCard 1175) are candidates for extraction; not touched here.

## Key details
- Icon registry exports 27 `_D` paths plus ARROW_LEFT_D, ARROW_RIGHT_D, PLAY_ALT_D; `src/lib/useSwipeTabs.ts` removed.
- CLAUDE.md line 13: rules are defaults, not hard bans.
