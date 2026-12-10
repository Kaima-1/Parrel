# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current task / state
- Done (pending push): Shop home sub-tab row restyled to match the store page — full-bleed glass bar, tabs spread evenly, wide active underline.

## Key decisions
- Stuck-detection uses `tabRef` + `getComputedStyle(tab).top` instead of the store's probe `insetRef`, because the shop's sticky offset is dynamic (depends on `--shop-head-h`).
- `pickTab(t, smooth)` — `smooth=true` for "See all" button (like store's `raiseTabs()`); `smooth=false` for tab taps (just `settle()`).
- Sub-tab row lives OUTSIDE SwipePane and OUTSIDE the `max-w-6xl` container (iOS fix: `overflow-x-clip` + `transform` break sticky; full-bleed bar like the store). It has its own inner `max-w-6xl mx-auto px-3 md:px-6` wrapper so the tabs still align with the pills and grid above.
- Sub-tab bar uses `glass-bar` (see-through, edge-to-edge like the store's sticky bar), not `glass-strong`; tabs are `flex-1 md:flex-none md:px-6` so they spread evenly on phones and pack left on desktop; active underline is a wide `absolute bottom-0 inset-x-4` bar, store-style.

## Locations worth remembering
- Store reference: `src/app/store/[handle]/StoreContent.tsx` (raiseTabs/settle at ~L67, stuck effect at ~L86, sticky tab row JSX at ~L310).
- Shop page: `src/app/page.tsx` — refs block ~L68, raiseTabs/settle + stuck effect ~L74, pickTab/pickCat ~L189, sub-tab row ~L231-239 (now outside SwipePane).
