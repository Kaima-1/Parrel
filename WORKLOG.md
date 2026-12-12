# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current state
- Sweep findings and Tasks 4–6 complete. No active tasks.
- Goal: enterprise-level architecture; shared utilities centralized, typed, tested and lint-clean.
- `npx tsc --noEmit` ✓; 99/99 tests ✓; `npm run build` ✓; eslint clean on all new utility files.
- Full lint still has 824 pre-existing errors (mostly explicit `any` and React 19 rules), not introduced by this work.

## Completed tasks
- Task 1: consolidated markup, in-view, active-section, device-media and long-press logic into `src/hooks/` and `src/lib/deviceMedia.ts`.
- Task 2: moved ref writes out of render in chat, dashboard, feed and MediaViewer.
- Task 3: stable keys in CreatePost; other mapped lists verified.
- Task 4: proper component and state types
  - `src/types/ui.ts`: shared `AnchorRect` and `MenuAction`.
  - `src/types/entities.ts`: `ProfileSummary`, `Profile`, `SuggestedProfile`, `StoreSummary`, `CommentLike`, `CommentRow`, `NotificationPost`, `NotificationRow`.
  - Replaced duplicate `SheetAction`, `OverlayAction`, `PostMenuItem` and `Choice` with `MenuAction` across menus, cards, viewer and post page.
  - Added exported prop interfaces for ActionSheet, ActionOverlay, AnchoredMenu, ChoiceSheet, FloatingMenu, PostMenu, ShareModal, ProfileView and StoreLinkCard.
  - Typed anchors, comment rows, notification rows, share targets and cached profile state; `ProfileTimeline` reposter accepts the nullable display name safely.
- Task 5: error boundaries
  - Root `error.tsx`/`global-error.tsx` now use Next 16 `retry` and the shared `ErrorPanel`.
  - `catchError`/`PaneErrorBoundary` keeps one failed dashboard tab or page from taking down the seller shell.
  - `checkout/error.tsx` adds cart-specific recovery. Other routes inherit the root boundary intentionally; they have no independent shell.
- Task 6: duplicate utilities consolidated
  - `src/lib/mediaType.ts` is the single video-extension check; `src/lib/text.ts` is the single whitespace/clip helper; `src/lib/storage.ts` is the single JSON browser-storage guard.
  - Migrated social SEO, insights, chat previews, AI route, carts, drafts, hidden items, recent searches, settings flags, recently viewed and seen pages to those helpers.
  - `src/lib/format.ts` is now the single price formatter for cart, dashboard balance and product metadata.
  - Added focused tests for media type, clipping and storage; suite is 99 tests.

## Sweep findings (2026-12-12) — resolved
- `src/lib/share.ts` wraps Web Share API and reports `shared | cancelled | unsupported | failed`; migrated all seven call sites and kept each fallback behaviour.
- `src/lib/first.ts` replaces five duplicated Supabase one-item join helpers; unit tested.
- `chat/page.tsx` width check now uses `isPhone()` instead of a raw 768 px comparison.
- Error-boundary finding was stale: `src/app/error.tsx` and `src/app/global-error.tsx` already existed since 059a8e9. No duplicate added.
- Stray Claude task log is ignored via `*.log`; `.open-next`, `.wrangler` and `coverage` added to ESLint ignores.

## Remaining
- Full lint cleanup (824 pre-existing errors) is a separate, larger effort.
- Storage is unit-tested but not in Safari private mode, blocked cookies or quota edge cases.

## Key details
- Icon registry exports 27 SVG path d-strings with `_D` suffix, plus ARROW_LEFT_D, ARROW_RIGHT_D, PLAY_ALT_D.
- `src/lib/useSwipeTabs.ts` removed; `src/components/ui/icons.tsx` is the centralized registry.
- CLAUDE.md line 13: rules are time-saving defaults, not hard bans.

## Git history
- 5f83b48 Task 6 utility consolidation; tsc, 99 tests and build green.
- 79ac264 error boundaries; eb4df86 shared types, share API, first helper.
- PR #3 merged (efdb3c2, c4d20d8); PR #2 PostCard DOMRect; PR #1 JSON guards + refs.
