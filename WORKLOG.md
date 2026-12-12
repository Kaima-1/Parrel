# Parrel worklog

Read at session start and after context compaction. Update after meaningful decisions. Short bullets; keep under 50 lines; prune stale entries.

## Current state
- Enterprise hardening pass complete (`b7642a7`); no active tasks.
- Verified: `npx tsc --noEmit` ✓; 103/103 tests ✓; `npm run build` ✓.
- Goal: enterprise architecture — centralized, typed, tested, lint-clean.

## Architecture contract (mandatory for every change)
- Server-only code and secrets live in `src/lib/server`; never import it from client code.
- Auth: `requireUser`/`requireAdmin` for cookie routes, `requireBearerUser` for bearer routes; privileged DB access only via the memoized `serviceClient()`.
- Supabase: `supabase/client` in the browser, `supabase/server` for SSR cookies; no ad-hoc clients.
- Outbound HTTP: `safeFetch` for user-supplied URLs; push endpoints only via `pushEndpoint`; every external call has a timeout.
- Money: state transitions through SQL RPCs, idempotent, append-only ledger; record failure, never fake success.
- Errors: details server-side (`console.error`), generic response to the caller.
- UI: server components by default, narrow client boundaries, reuse house components; persisted client data via `readJson`/`writeJson`; a11y attributes required.
- Add a boundary only when it isolates a real independent failure mode; no speculative layers.
- New logic gets a test. Before commit: `npx tsc --noEmit`, `npx vitest run`, `npm run build`; lint touched files.
- Never edit `.env*` or print secrets. `.eslint-report.json` is generated; never commit.

## Recent (2026-12-12, b7642a7)
- Push SSRF: browser-host allowlist enforced at subscribe and before every send; key sizes capped.
- Live payouts without Paystack keys fail instead of faking success; refunds idempotent; Paystack 15s timeout.
- Bearer auth centralized; AI describe requires a store and clamps quota to 1–100.
- Cached service client; health and bank routes stop leaking provider details; banks cached 24h.
- A11y sliders/options, regex purity, stale-callback fixes.

## Remaining
- Full lint cleanup: 1014 errors (674 `any`, 91 unused, 70 set-state-in-effect, 64 `<img>`, React 19 warnings). Separate effort; do not mix with behavior changes.
- Storage helpers are unit-tested; real Safari private mode and blocked cookies still unverified.
- Large pages are extraction candidates: showcase 3673 lines, chat 1636, PostCard 1175.
- Refund idempotency is a status pre-check, not atomic; push allowlist excludes self-hosted services.

## Completed earlier
- Shared utilities: share API, one-item joins, media type, text clipping, JSON storage, price formatting.
- Error boundaries: root, global, dashboard panes, checkout.
- Shared UI/entity types; ref writes moved out of render; stable list keys; chat phone check centralized.

## Key details
- Icon registry exports 27 `_D` paths plus ARROW_LEFT_D, ARROW_RIGHT_D, PLAY_ALT_D; `src/lib/useSwipeTabs.ts` removed.
- `CLAUDE.md` line 13: rules are defaults, not hard bans.
