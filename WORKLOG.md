# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current task / state
- COMPLETED: Enterprise cleanup and bug sweep finished.
- PR #1 (refactor/enterprise-cleanup → main) is open, awaiting merge. Type check passed, build skipped per CLAUDE.md hook rules. Browser preview verified all guarded paths render without crash.

## Prior
- Shop home sub-tab row — full-bleed glass-bar. Pushed 898b4cd.
- Shop product grid — reverted to fixed 3/5 column layout. Pushed 6ba51a2.

## Key decisions
- Stuck-detection uses `tabRef` + `getComputedStyle(tab).top` instead of the store's probe `insetRef`, because the shop's sticky offset is dynamic (depends on `--shop-head-h`).
- `pickTab(t, smooth)` — `smooth=true` for "See all" button (like store's `raiseTabs()`); `smooth=false` for tab taps (just `settle()`).
- Sub-tab row is a direct child of `<main>` (outside SwipePane), with its own `max-w-6xl` inner wrapper; the hero + deals rail block is a plain div above it, and the grid has its own SwipePane below it.
- Main tab band (headRef) uses `glass-bar` to match the sub-bar and top bar.

## Precedence rule (updated)
- CLAUDE.md line 13: "Precedence: every rule in this file is a time-saving default, not a hard ban. When the user explicitly asks for something in the prompt (a command, an edit, a file to read or run), the explicit request wins over any default here. The defaults apply only when the user hasn't asked for that specific thing — or when the ship skill is in effect."

## Locations worth remembering
- Store reference: `src/app/store/[handle]/StoreContent.tsx` (raiseTabs/settle at ~L67, stuck effect at ~L86, sticky tab row JSX at ~L310).
- Shop page: `src/app/page.tsx` — refs block ~L68, raiseTabs/settle + stuck effect ~L74, pickTab/pickCat ~L189, sub-tab row ~L290-303 (direct child of main).

## Supabase SQL access (2026-12-11)
- Every session can now run SQL directly: Postgres conn string saved in user memory (reference_supabase_db.md), tested via psql (`select 1` ok). `.env.local` API keys alone can't run DDL.
