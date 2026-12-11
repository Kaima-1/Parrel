# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current task / state
- Done (pending push): Shop home sub-tab row restructured per image 7.png — in-flow below deals rail, two-tier sticky (main pills stick below top bar; sub-tabs stick below main pills), returns to in-flow position on scroll back to top.

## Key decisions
- Stuck-detection uses `tabRef` + `getComputedStyle(tab).top` instead of the store's probe `insetRef`, because the shop's sticky offset is dynamic (depends on `--shop-head-h`).
- `pickTab(t, smooth)` — `smooth=true` for "See all" button (like store's `raiseTabs()`); `smooth=false` for tab taps (just `settle()`).
- Sub-tab row lives INSIDE SwipePane, in-flow between deals rail and product grid (refs: `anchorRef`, `tabRef`). It has its own inner `max-w-6xl mx-auto px-3 md:px-6` wrapper so tabs align with pills and grid.
- Sub-tab bar uses `glass-bar` (edge-to-edge); tabs are `flex-1 md:flex-none md:px-6` (spread evenly on phones, pack left on desktop); active underline is wide `absolute bottom-0 inset-x-4` bar, store-style.
- Main-tab band moved to direct child of `<main>` (line 216) with inner width wrapper — gives sticky band room to travel; prior `max-w-6xl` wrapper was only as tall as the band, preventing sticky.

## Precedence rule (updated)
- CLAUDE.md line 13: "Precedence: every rule in this file is a time-saving default, not a hard ban. When the user explicitly asks for something in the prompt (a command, an edit, a file to read or run), the explicit request wins over any default here. The defaults apply only when the user hasn't asked for that specific thing — or when the ship skill is in effect."

## Locations worth remembering
- Store reference: `src/app/store/[handle]/StoreContent.tsx` (raiseTabs/settle at ~L67, stuck effect at ~L86, sticky tab row JSX at ~L310).
- Shop page: `src/app/page.tsx` — refs block ~L68, raiseTabs/settle + stuck effect ~L74, pickTab/pickCat ~L189, sub-tab row ~L231-239 (now outside SwipePane).
