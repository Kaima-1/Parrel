# Parrel worklog

Read at session start and after any context compaction. Update after meaningful decisions or state changes. Short bullets; keep under 50 lines; prune stale entries.

## Current task / state
- No active tasks

## Impactful Architectural Improvements (to complete)

1. Extract shared logic into hooks - consolidate repeated patterns across codebase
2. Standardize refs-to-state conversions - fix all React 19 ref-mutation-during-render anti-patterns (localStorage JSON.parse guards already in place)
3. Fix key prop issues in lists across all components
4. Create proper type definitions for component patterns and state
5. Add missing error boundaries throughout component tree
6. Review and consolidate duplicate utility functions in lib/

## Completed Tasks
- **Task 1 (cont'd) round 3**: Extended `useInView` with `threshold` + `delay` (dwell-cancel-on-exit); added `useActiveSection` scroll-spy hook
  - PostCard.tsx view-recording → useInView(cardRef, cb, { threshold: 0.6, delay: 1000, active: !recorded })
  - showcase/page.tsx inline scroll-spy → useActiveSection(ids, { rootMargin, threshold }) returning [active, setActive]
  - PostVideo.tsx play/pause-on-visibility loop → useInView threshold 0.6 + onExit; useInView gained onExit
  - tsc ✓, pushed as commits 7f607de + db98fa9; no raw IntersectionObserver remains outside src/hooks
- **Task 1**: Extract shared markup logic into hooks
  - Created `src/hooks/useMarkupEditor.ts` hook consolidating markup state
  - Updated `src/features/feed/components/PostMediaEditor.tsx` to use the hook
  - Updated `src/features/media/VideoEditor.tsx` to use the hook
  - Build passes ✓, type check passes ✓, all 86 tests pass ✓
  - Pushed as commit dea6487

- **Task 2**: Standardize refs-to-state conversions - fix all React 19 ref-mutation-during-render anti-patterns
  - Fixed `src/app/chat/page.tsx`: Wrapped convRef, messagesRef, activeChatsRef, hasMoreRef assignments in useLayoutEffect
  - Fixed `src/app/dashboard/layout.tsx`: Removed unused slideRef/slideAnim; wrapped seen/last ref mutations in useLayoutEffect
  - Fixed `src/app/feed/page.tsx`: Removed postsRef entirely (was unused after refactor); updated to use posts.length directly
  - Fixed `src/components/media/MediaViewer.tsx`: Added useLayoutEffect to sync mutedRef, rateRef, boostRef after render
  - Build passes ✓, type check passes ✓, all 86 tests pass ✓

- **Task 3**: Fix key prop issues in lists across all components
  - Fixed `src/features/feed/components/CreatePost.tsx`: preview div key `index` → `p.id` with stable UUID generation in `handleFileChange`
  - `src/features/shop/ProductForm.tsx`: already had stable keys (`v.name`, `g.id`, etc.) - verified correct
  - `src/features/shop/ProductGrid.tsx`: already using child's own key with fallback - verified correct
  - Remaining `key={index}` in `CreatePostModal.tsx` line 150: single video/img element, not a list map - acceptable
  - `npx tsc --noEmit` passed; `npm run lint` passed (exit code 0)

## Uncompleted Tasks
- **Task 4**: Create proper type definitions for component patterns and state
- **Task 5**: Add missing error boundaries throughout component tree
- **Task 6**: Review and consolidate duplicate utility functions in lib/

## Sweep findings (2026-12-12)
- Ad-hoc (not on the list): consolidated duplicated `matchMedia` checks into `src/lib/deviceMedia.ts` (`isPhone`, `isCoarsePointer`, `isPhoneView`, `isStandalone`); migrated 10 call-sites; pushed as c096fbb
- Intentionally left local: Navbar.tsx (live MediaQueryList), useLongPress.ts (coarse + recent-touch compound), `prefers-color-scheme` / `prefers-reduced-motion` queries
- Unrelated findings:
  - `(navigator as any).share` duplicated in ShareModal.tsx:87, MessageBubble.tsx:193, PostCard.tsx:532 — lib/ extraction candidate (Task 6)
  - No `error.tsx` boundary files in src/app/ (Task 5 still open)
  - chat/page.tsx:676 `window.innerWidth < 768` could become `isPhone()`
  - Stray untracked `C…claude…tasksdev2.log` at repo root — a Claude task log, not project code

## Key details
- Icon registry exports 27 SVG path d-strings: USER_D, LOCK_D, CARD_D, SHIELD_D, BOX_D, INVITE_D, HEART_A_D, HEART_B_D, BELL_D, DATA_D, PALETTE_D, HELP_D, CHAT_D, DOC_D, SWAP_D, OUT_D, SEARCH_D, CHART_D, INFO_D, STORE_A_D, STORE_D, CAL_D, KEY_ACCOUNT_D, MAIL_ACCOUNT_D, DEVICES_ACCOUNT_D, ADS_ACCOUNT_D, TRASH_D, STAR_D, PLAY_D, PLAY_ALT_D, BACK_D, MORE_D, SAVE_D, SHARE_D, REPLY_D, MESSAGE_D, GRID_D, ARROW_LEFT_D, ARROW_RIGHT_D.
- Files updated: chat/page.tsx, feed/components/PostCard.tsx, features/chat/media/AttachmentViewer.tsx, features/shop/Reviews.tsx, features/ui/PhotoStrip.tsx, dashboard/reviews/page.tsx, settings/account/page.tsx, settings/about/page.tsx, settings/about/profile.tsx.
- File deleted: `src/lib/useSwipeTabs.ts` (was deprecated).
- File added: `src/components/ui/icons.tsx` (new centralized registry).

## Git history
- PR #3: MERGED to main
- Commit efdb3c2: fix: update import and usage of MediaViewer to AttachmentViewer in chat page
- Commit c4d20d8: feat: centralize SVG icon paths in registry with _D suffix pattern
- PR #2 (26415d5): PostCard isFinite DOMRect guard + WORKLOG, MERGED.
- PR #1 (34f47a4): JSON.parse guards + React 19 ref→state conversions, MERGED.
- Commit dea6487: refactor: extract shared markup logic into useMarkupEditor hook
- Commit 4b69bac: refactor: fix React 19 ref-mutation-during-render anti-patterns

## Precedence rule
- CLAUDE.md line 13: "Precedence: every rule in this file is a time-saving default, not a hard ban..."