# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current task / state
- In progress: Fix shop home page sub-tab stickiness on mobile by moving sub-tab row outside SwipePane (iOS `overflow-x-clip` + `transform` break sticky).

## Key decisions
- Shop home sub-tab row stays sticky below the search header (`glass-strong`, not `glass-bar`); no notch strip needed because the row is never at the very top.
- Stuck-detection uses `tabRef` + `getComputedStyle(tab).top` instead of the store's probe `insetRef`, because the shop's sticky offset is dynamic (depends on `--shop-head-h`).
- `pickTab(t, smooth)` — `smooth=true` for "See all" button (like store's `raiseTabs()`); `smooth=false` for tab taps (just `settle()`).
- Sub-tab row moved OUTSIDE SwipePane (iOS fix: `overflow-x-clip` + `transform` on inner div break `position: sticky` on descendants).
- Removed double horizontal padding: dropped `px-3 md:px-6` from SwipePane className.

## Locations worth remembering
- Store reference: `src/app/store/[handle]/StoreContent.tsx` (raiseTabs/settle at ~L67, stuck effect at ~L86, sticky tab row JSX at ~L310).
- Shop page: `src/app/page.tsx` — refs block ~L68, raiseTabs/settle + stuck effect ~L74, pickTab/pickCat ~L189, sub-tab row ~L231-239 (now outside SwipePane).
