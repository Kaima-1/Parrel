# Parrel UI/UX contract

Read before adding a screen, flow or visible state. `docs/VIEWOPT.md` covers device, safe-area, keyboard and skeleton mechanics; this file is the product design standard.

## 1. Design brief (write before code)

Every new feature or screen starts with this six-line brief in the task plan:

```
Goal: the one user job this does.
Primary action: the one control that completes it.
Entry / exit: how the user arrives, what back/close does.
States: loading, empty, error, success, disabled, offline.
Data / failure: what is read or written, and what the user sees if it fails.
Not doing: explicit scope cuts.
```

Two primary actions means the feature is too big: split it or choose one.

## 2. House system (do not reinvent)

- **Colour:** use the theme tokens in `src/app/globals.css` (`--brand`, `--accent`, `--app-bg`, `--surface`, `--surface-2`, the gray/blue scales). Never add raw hex values or a second palette. Every surface must work in light and dark (`.dark`).
- **Surfaces:** `ui-card`, `ui-card-sm`, `ui-panel`, `ui-list`, `ui-tilecard`, `ui-glass`, `glass`, `glass-pop`, `scrim`. Radii are 28px for cards/panels, 22px for small cards, pill for fields and chips. Reuse `src/components/ui/Surface.tsx` (`Card`, `Group`, `Row`, `Stat`, `Panel`, `Tile`, `BarRow`, `Spark`, `Bars`, `SettingsShell`).
- **Controls:** `ui-btn` (primary), `ui-btn-ghost` (icon/secondary), `ui-chip`, `ui-seg`, `field` / `ui-field`. One primary button per view; everything else is secondary or ghost.
- **Overlays:** `BottomSheet`, `ActionSheet`, `ChoiceSheet`, `ConfirmHost`, `ToastHost`, `UndoBar`, `AnchoredMenu`, `FloatingMenu`, `ShareModal`. Do not build a one-off modal, menu or toast.
- **Icons:** path constants from `src/components/ui/icons.tsx` rendered through the house `Icon`; do not inline one-off SVGs outside charts and illustrations.
- **Spacing and type:** 4px scale, 16px page gutter through `ui-wrap` (max 720px), existing type sizes and weights. Headings are extrabold/tight; secondary text is 12.5–13px; money and counts use tabular numbers (`ui-num`).
- **Images:** `CachedImage` or `ProductImage`; always reserve width and height so content does not jump.
- **Motion:** house keyframes and easing only; 120–380ms; respect `prefers-reduced-motion` (already global).

## 3. Screen structure

- Phone first at 375px, then tablet, then desktop. `md` (768px) is where phone chrome becomes the desktop sidebar. Touch tablets keep touch behaviour.
- One page owns one scroll region. Headers stick under the app top bar; fixed bottom actions sit above the bottom nav plus `env(safe-area-inset-bottom)`; full-height layers use `100dvh` and `vv-fixed` (see `VIEWOPT.md`).
- Use `SettingsShell` for settings-style pages and `PageHeader` for a single title bar. Do not recreate navigation chrome inside a page.
- Long lists paginate or load progressively. Never render an unbounded list in one pass.
- A screen must be usable at 320px wide and at 200% text zoom.

## 4. States are part of the feature

- **Loading:** route `loading.tsx` or the matching `PageSkeletons` component. The skeleton must mirror the real layout. Never show counts, prices or empty-state copy while loading.
- **Empty:** say what belongs here, why it is empty, and give one action. No dead ends.
- **Error:** plain language, what to do next, and a retry. Keep the user's input. Log provider detail server-side; never show raw errors or stack traces.
- **Success:** confirm immediately with a toast, inline state or undo. Optimistic updates must roll back on failure.
- **Disabled:** disable only when the action cannot work, and show the reason inline or in a hint. Never leave a dead button unexplained.
- **Offline / slow:** show progress, then a timeout with retry. No infinite spinner.

## 5. Interaction

- Every tap target is at least 44×44px (`tap-44` when needed); use `press`/active feedback. Hover states are enhancements, never the only way to act.
- Destructive actions go through `ConfirmHost` and name the consequence. Reversible actions prefer `UndoBar` over a confirm.
- Sheets and full-screen layers close on back/Escape, restore focus, and lock page scroll while open (`useHistoryLayer`).
- Use toasts for lightweight feedback; do not use `alert`/`confirm`. Avoid blocking modals unless the action is irreversible or legally required.
- Gestures must have a visible button equivalent. Never make a gesture the only path.
- Forms validate on blur or submit, not on every keystroke. Show errors next to the field and announce them to screen readers.

## 6. Accessibility is acceptance criteria

- Use the right element: link for navigation, button for actions. Icon-only buttons need `aria-label`. Inputs need a visible or `sr-only` label.
- Expose state, not just style: `aria-selected`, `aria-pressed`, `aria-expanded`, `aria-current`, `aria-valuenow`/`aria-valuetext` for sliders.
- Keyboard: every action reachable; visible `:focus-visible`; focus moves into a sheet/modal and returns to the trigger on close.
- Contrast: 4.5:1 for body text, 3:1 for large text and meaningful UI. Never use colour alone to carry meaning.
- Images need alt text (empty alt when decorative); errors and async updates are announced (`role="alert"`/`aria-live`).
- Reduced motion and dark mode are tested, not assumed.

## 7. Copy

- Sentence case, active voice, specific. Buttons are verbs: “Save changes”, not “Submit”.
- Errors say what happened and what to do; never blame the user or expose provider text. Empty states say what goes here and offer the next action.
- Confirmations name the object and consequence. Toasts are short and past tense (“Post deleted”).
- One name per concept everywhere. No exclamation marks, jargon or filler.

## 8. Performance and perceived speed

- Server Components by default; add `"use client"` only at the smallest interactive boundary. Do not fetch in render or create request waterfalls.
- Cache and dedupe reads where the app already does; paginate feeds and lists. Images go through the house components with reserved dimensions.
- Avoid layout shift: reserve space for media, use skeletons that match, and never insert content above the user's reading position.
- Keep first interaction fast on a mid-range phone: no heavy library for a small interaction.

## 9. Definition of done

- [ ] Six-line brief written and scope cuts named.
- [ ] Phone (375px) and desktop (1280px) checked; 320px and 200% zoom do not break.
- [ ] Light and dark mode checked.
- [ ] Loading, empty, error, success, disabled and offline states handled.
- [ ] Keyboard-only path works; focus visible and managed.
- [ ] Screen-reader names, states and error announcements present.
- [ ] Reduced motion respected.
- [ ] House components, tokens, radii and copy used; no new palette or one-off overlay.
- [ ] Skeleton matches the final layout; no counts while loading.
- [ ] `npx tsc --noEmit`, `npx vitest run` and `npm run build` pass; touched files lint-clean.

## 100. Brief: Add to cart tray optimization (2026-12-24)

Goal: match the "Add to cart" tray design to the provided high-fidelity reference.
Primary action: select options and add to cart/buy.
Entry / exit: opens from product page; closes via "×", backdrop tap, or after action.
States: selected variant highlights, stock counts (e.g. "Only 4 left"), discount timer, and disabled out-of-stock states.
Data / failure: reads product/variant data; shows inline errors for selection or stock issues.
Not doing: no backend schema changes; timer and "HOT" badges are UI-only refinements for the reference match.

## 10. Brief: admin skeleton and tab panes (2026-12-13)

Goal: the admin console shows one section at a time and a loading screen shaped like the real page.
Primary action: pick a section from the desktop sidebar or the phone tab bar.
Entry / exit: /admin after the auth check; sections switch in place, no route change.
States: loading (AdminPageSkeleton), empty and error inside each pane, "Admins only" without permission.
Data / failure: admin RPCs; the skeleton waits and shows no counts. A failed read renders inside its own pane.
Not doing: no new admin sections or actions, no change to the real page layout or palette.
Files: src/app/admin/page.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md.

## 11. Brief: feed video mute sync (2026-12-13)

Goal: a feed video's sound icon always matches what the video is doing.
Primary action: tap the speaker on a post video to switch sound on or off.
Entry / exit: scrolling a video into view plays it, scrolling it out pauses it; the button stays put.
States: muted, unmuted, and browser refused sound (plays muted, button shows muted).
Data / failure: no reads or writes; when the browser blocks unmuted play, the app mutes and updates the button instead of leaving the icon wrong.
Not doing: no new controls, no change to autoplay rules, no per-video mute settings.
Files: src/components/media/PostVideo.tsx, docs/UIUX.md.

## 12. Brief: long-press preview matches the feed (2026-12-13)

Goal: a comment, reply or repost keeps its own colours when it is lifted above the action menu.
Primary action: hold the comment to open its actions.
Entry / exit: hold opens the overlay; release closes it without an action.
States: lifted preview on the feed surface, menu open.
Data / failure: no reads or writes; no extra tint or card colour behind the lifted text.

## 13. Brief: product card font sizes match reference images (2026-12-17)

Goal: product card tiles use readable proportional fonts matching the reference images (title ~16px bold, store name ~13px muted, price ~18px bold, compare price ~13px line-through), with a store name row between title and price.
Primary action: tap the card image/title to open the product page.
Entry / exit: cards appear on home, explore, store, related and cart-suggestion grids; tapping navigates to /product/[id].
States: default (in stock), low stock badge, rating row, on-sale strike-through, sold out overlay, long-press preview.
Data / failure: reads product fields (title, stores.name, price, compare_at_price, stock); no writes.
Not doing: no change to photo slides, badge colour, buyer avatars, cart button, or long-press preview layout.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md.
Not doing: no change to press feedback, menu actions or layout.
Files: src/features/feed/components/PostCard.tsx, src/components/ui/LongPressArea.tsx (back to its earlier press feedback), docs/UIUX.md.

## 13. Brief: edit post is the post page (2026-12-13)

Goal: edit a post on the same page that shows it, with every post action still working.
Primary action: tap Done to save the caption or attached product.
Entry / exit: /post/[id]/edit from the post menu; back asks before discarding changes.
States: loading (SinglePostSkeleton), denied (own posts only), saving, save error, saved; all view states stay exactly as the post page.
Data / failure: the post page's reads plus the store and attached product in edit mode; writes content and post_products. A failed save keeps the draft and shows an inline error.
Not doing: no media editing, no new post actions, no change to post page behavior.
Files: src/features/feed/components/PostDetail.tsx, src/app/post/[id]/page.tsx, src/app/post/[id]/edit/page.tsx, docs/UIUX.md.

## 14. Brief: status bar blends into the top bar (2026-12-13)

Goal: the phone's status bar area (time, battery) is one continuous surface with Parrel's top bar, like Instagram and the chat room header — no visible band or line between them.
Primary action: nothing new to tap; it is a surface change to the existing top bar and loading-state top bar.
Entry / exit: every mobile page with the app top bar and every loading skeleton; on phones the glass top bar already spans the notch, so the status-bar strip simply shows the same glass.
States: light and dark mode; the glass tint now reaches to the very top; profile pages (hidden top bar) are untouched.
Data / failure: no reads or writes; no layout movement — content spacing, heights and z-order stay as they were.
Not doing: no new controls, no change to the top bar's content, icons or border, no desktop changes.
Files: src/components/layout/Navbar.tsx, src/components/layout/NavChrome.tsx, docs/UIUX.md.

## 15. Brief: lift the new-post bottom bar above the home indicator (2026-12-13)

Goal: on the new-post page, the Save draft / Share bar sits visibly above the iOS home-indicator line, not flush against it.
Primary action: none new; it is a spacing change to the page's pinned bottom bar.
Entry / exit: the bar is always pinned to the bottom of the phone layout; no change on desktop.
States: light and dark; on iPhone (viewport-fit: cover) the gap is the safe-area inset plus a small constant, on devices without one a plain floor.
Data / failure: no reads or writes; only the bottom bar's padding changes, so buttons, content and scroll behaviour are untouched.
Not doing: no change to the buttons, the top bar, the post edit route (which has no bottom bar), or desktop.
Files: src/app/create/page.tsx, docs/UIUX.md.

## 16. Brief: edit page gets the new-post options (2026-12-13)

Goal: the post edit page offers the same post options as the new-post page — Add location, the five "More options" toggles (commenting, like count, repost count, reposting, profile visibility) — plus a pinned bottom Done bar, all persisted on save.
Primary action: flip a toggle or set a location, then tap Done in the bottom bar to save; the bar's button mirrors the new-post bar's primary button.
Entry / exit: /post/[id]/edit only; the bar is pinned to the bottom on phones (safe-area aware, matching the new-post bar) and every new control is edit-mode only.
States: toggles and the location reflect the post's saved values on load; Done is disabled until something changed, and shows a saving state; a failed save keeps the edits and shows the inline error.
Data / failure: one posts update scoped to the owner persists location, comments_off, hide_like_count, hide_share_count, reposts_off, hide_from_profile; an error keeps the page open with the inline message.
Not doing: no Save draft (the post exists), no media editing, no change to the public post view or its action bar.
Files: src/features/feed/components/PostDetail.tsx, src/app/create/page.tsx, docs/UIUX.md.

## 17. Brief: chat post card opens the post media preview (2026-12-13)

Goal: tapping a shared post card with media in the chat conversation opens the full-screen post media preview with the engagement dock (the same MediaViewer the post card and post page use), not the post's own page.
Primary action: tap the post card (whole card is the target) to open MediaViewer with the post's media, engagement dock and action menu.
Entry / exit: the chat conversation view, on a message carrying a /post/[id] link; exit is the viewer's own close.
States: viewer shows the post's media with the engagement dock; text-only posts (no media) keep the post-page link; the missing-post and loading states are unchanged.
Data / failure: on tap the post row is fetched and hydrated, then registered in the mediaFeed registry so the viewer can open it; if the fetch fails or the post is gone the viewer does not open.
Not doing: no change to the SharedHistory details grid (its tap overlay keeps navigating to the post), product or store cards, raw shared photo/video in-chat viewer, or new controls.
Files: src/features/chat/SharedPreview.tsx, src/features/chat/MessageBubble.tsx, src/app/chat/page.tsx, docs/UIUX.md.

## 18. Brief: post thumbnails in the details grid become compact rows (2026-12-13)

Goal: shared posts in the chat details page (SharedHistory, Posts tab and the long-press menu preview) render as compact horizontal rows matching the Products tab cards, instead of tall vertical cards.
Primary action: tap the row to open the post (the existing tap overlay in SharedHistory routes to the post page; no new affordance).
Entry / exit: chat details grid (`fluid` SharedPreview); exit is the post page's own back. The in-conversation post card (MessageBubble, non-fluid) keeps the tall card and MediaViewer flow.
States: media post shows a square thumbnail; text-only post shows an icon placeholder; missing post and loading are unchanged; text line truncates like the Products card.
Data / failure: same post-row lookup as before; a missing post still shows "This post is no longer available."
Not doing: no changes to the in-conversation post card, the Products/Stores/Media rows, SharedHistory's tap overlay/routing, or new controls.
Files: src/features/chat/SharedPreview.tsx, docs/UIUX.md, WORKLOG.md.

## 19. Brief: post page replies section removed, engagement row matches the post card (2026-12-13)

Goal: the post detail page drops the "Post your reply" input box; its engagement row keeps working and matches the post card layout (left group like/comments/repost/share, bookmark on the right, views line below).
Primary action: like, repost, share, save work exactly as on the post card; the comment button is display-only (icon + reply count, like the card's comment panel trigger), since replies are already shown on the page as a thread.
Entry / exit: post detail page (`/post/[id]`) and edit mode; unchanged.
States: `hide_like_count` hides the like count; `reposts_off` hides the repost button; `comments_off` keeps its "Replies are turned off" notice; `viewOnly` (`?from=tag`) hides the comment button; zero counts stay hidden, matching the card.
Data / failure: no new writes; removing the reply form and its submit path means the page no longer creates comments, only reads them (top-level + nested replies thread unchanged).
Not doing: no change to the post card itself, the replies thread rendering, comment like/delete, or edit mode.
Files: src/features/feed/components/PostDetail.tsx, docs/UIUX.md, WORKLOG.md.

## 20. Brief: product card options menu via long press on mobile and iPad (2026-12-13)

Goal: the 3-dot product menu button is hidden on phones and iPads; instead, long-pressing anywhere on the card opens the options popup via the global long press haptic.
Primary action: long-press the product card to open the menu (haptic feedback included).
Entry / exit: the card's existing tap area remains the primary navigation; long-press activates the menu.
States: menu opens on long-press; tap works normally for navigation; no visible button on mobile/iPad.
Data / failure: no reads or writes; menu activation method changes only.
Not doing: no change to menu items or desktop behavior; desktop keeps the 3-dot button.
Files: src/features/shop/ProductCard.tsx, src/features/shop/ProductMenu.tsx, docs/UIUX.md.

## 21. Brief: fluid thumbnail rows left-align their text (2026-12-13)

Goal: the compact rows in the chat details page (SharedPreview in `fluid` mode: image posts, products and stores) consistently left-align their text blocks; image-post rows currently center their "POST" label and caption because they render as `<button>` (browser-centered button text), unlike the anchor-based text-only post / product / store rows.
Primary action: none changes — tap targets and routing are untouched; only the text alignment of the row content changes.
Entry / exit: chat details grid (Posts / Products tabs); unchanged.
States: loading, missing post/product and media-placeholder rows keep their layout; text truncation is unchanged.
Data / failure: no reads or writes change.
Not doing: no change to the in-conversation (non-fluid) post card, SharedHistory's tap overlay/selection, or the media rows.
Files: src/features/chat/SharedPreview.tsx, docs/UIUX.md, WORKLOG.md.

## 22. Brief: fluid post rows show @username above caption, no POST label (2026-12-13)

Goal: the compact post rows in the chat details page show the author's @username in a bold top line and the caption below it in muted gray, with no "POST" label.
Primary action: tap the row to open the post (unchanged routing); the visual change only reorders/labels the text block.
Entry / exit: chat details grid, Posts tab; unchanged.
States: loading and missing rows keep their current look; a post with no author shows only the caption line.
Data / failure: no change to reads or writes.
Not doing: no change to the in-conversation (non-fluid) post card, the Products / Stores rows, or SharedHistory's tap overlay/selection.
Files: src/features/chat/SharedPreview.tsx, docs/UIUX.md, WORKLOG.md.

## 23. Brief: product card long press uses ActionOverlay like system actions (2026-12-13)

Goal: the 3-dot product menu button is hidden on phones and iPads; instead, long-pressing anywhere on the card opens the options popup via the global long press haptic.
Primary action: long-press the product card to open the menu (haptic feedback included).
Entry / exit: the card's existing tap area remains the primary navigation; long-press activates the menu.
States: menu opens on long-press; tap works normally for navigation; no visible button on mobile/iPad.
Data / failure: no reads or writes; menu activation method changes only.
Not doing: no change to menu items or desktop behavior; desktop keeps the 3-dot button.
Files: src/features/shop/ProductCard.tsx, src/features/shop/ProductMenu.tsx, docs/UIUX.md.

## 25. Brief: chat message text bumped up to match WhatsApp (2026-12-14)

Goal: received and sent text-message bubbles read at WhatsApp's size on phones.
Primary action: reading text messages; nothing to tap.
Entry / exit: chat conversation view; unchanged.
States: incoming bubble (#EFE9DB dark:#16146A), outgoing bubble (--bubble-me), voice notes, captions and shared-post notes all at 17px with WhatsApp's tight line spacing; file name/size metadata stays 14px.
Data / failure: no reads or writes; only inline font-size class changes in chat components.
Not doing: composer input, refused-message system bubble, file metadata, chat list previews, or any desktop layout change.
Files: src/features/chat/MessageBubble.tsx, src/features/chat/OutboxBubble.tsx, docs/UIUX.md.

## 24. Brief: chat list pane responsive width on desktop resize (2026-12-14)

Goal: the chat list pane on desktop uses proportional width instead of fixed 380px, leaving more room for conversations on mid-sized desktop viewports (768-1100px).
Primary action: resize the browser window; the panes adjust proportionally with max-width caps.
Entry / exit: desktop chat page with two-pane layout; unchanged.
States: mobile (full-width list), small desktop (300px list), medium desktop (340px list), large desktop (380px list).
Data / failure: no reads or writes; only CSS width classes change.
Not doing: no change to mobile layout, interaction, colors, or skeleton structure.
Files: src/app/chat/page.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md.

Goal: long-pressing a product card on mobile or iPad lifts a preview of the card over a blurred backdrop with ActionOverlay and runs all product actions cleanly, matching chat bubbles, comments, and chat list rows.
Primary action: press and hold anywhere on the product card to open ActionOverlay; tap still opens the product page and horizontal swipe still changes variant photos.
Entry / exit: any product grid or rail (home, explore, store, related products); tap backdrop or press Escape to close.
States: pressing squeeze on the whole card, open overlay with lifted card preview (matching active swiped variant, sale badge, sold-out badge, rating/store, price), owner vs non-owner actions (Edit product vs Report), sold-out hides Add to cart, toast and ShareModal stay alive after closing the overlay.
Data / failure: auth user is fetched when the menu opens so owner detection and reporting work on long press; failed copy/report/sold-out shows a toast without navigating.
Not doing: no change to desktop 3-dot button placement/actions, product page ProductMenu trigger, or product card grid layout.
Files: src/features/shop/ProductCard.tsx, src/features/shop/ProductMenu.tsx, docs/UIUX.md, WORKLOG.md.

## 26. Brief: sticky buy bar on product page (2026-12-14)

Goal: the "Add to cart" / "Buy now" row on the product page stays reachable while scrolling down the page.
Primary action: tap Add to cart or Buy now; the row sticks under the app top bar once scrolled past.
Entry / exit: product page `/product/[id]`; unchanged.
States: disabled (out of stock / store on break), added (green "Added to cart"), loading handled by the page's existing skeleton; sticky behaviour identical on phone and desktop.
Data / failure: no reads or writes change; only CSS positioning of the existing button row.
Not doing: no change to button copy, colours, quantities, variants, or desktop layout; position stays in current spot in the buy box.
Files: src/app/product/[id]/page.tsx, docs/UIUX.md.

## 27. Brief: store owners order product variations (2026-12-14)

Goal: a store owner controls the order their variations appear to shoppers instead of creation order.
Primary action: tap the up or down arrow on a variation row in the product form; the row moves and the new order is saved with the product.
Entry / exit: dashboard product create/edit form, variations section; saving returns to the products list as before.
States: first row's up arrow and last row's down arrow disabled; a single variation hides the controls and hint; position label "Position 2 of 4"; shoppers see the saved order on the product page chips, the card photo swipe and the add-to-cart pick.
Data / failure: new nullable `product_variants.sort_order` column backfilled from creation order; order saved with the existing delete-and-insert save; a failed save shows the form's existing error line.
Not doing: no drag and drop, no reordering of option groups or product photos, no change to cart or checkout.
Files: src/features/shop/ProductForm.tsx, src/features/shop/ProductCard.tsx, src/features/shop/ProductMenu.tsx, src/app/product/[id]/page.tsx, src/lib/posts.ts, supabase/migrations/137_variant_order.sql, docs/UIUX.md.

## 28. Brief: sticky buy, checkout and place-order bars (2026-12-14)

Goal: each page's price-plus-primary-action row stays reachable under the app top bar while the page scrolls.
Primary action: Add to cart / Buy now on a product, Checkout in the cart, Place order at checkout.
Entry / exit: product `/product/[id]`, cart `/cart`, checkout `/checkout`; no navigation changes.
States: disabled buttons behave as today (out of stock, nothing selected, placing); the cart bar is hidden when the cart is empty; cart and checkout bars show on phone and tablet only because desktop already has the sticky summary card.
Data / failure: no reads or writes change; only the position and background of the existing rows.
Not doing: no change to button copy, colours, quantities, variant choice, the navy pill on the product page, or the desktop layout.
Files: src/app/product/[id]/page.tsx, src/app/cart/page.tsx, src/app/checkout/page.tsx, docs/UIUX.md, docs/VIEWOPT.md, WORKLOG.md.

## 29. Brief: "Add product" stays on one line (2026-12-14)

Goal: the "Add product" button labels never wrap to two lines in any view.
Primary action: tap the "Add product" pill/button to open the product form.
Entry / exit: dashboard `/dashboard` and `/dashboard/products`; no navigation changes.
States: no new states; just copy that fits on one line at all widths.
Data / failure: no reads or writes; only whitespace handling on the labels.
Not doing: no change to colours, sizing, layout, or any other button copy.
Files: src/app/dashboard/page.tsx, src/app/dashboard/products/page.tsx, docs/UIUX.md, WORKLOG.md.

## 30. Brief: individual media deletion in grouped chat bubbles (2026-12-14)

Goal: deleting a single photo, video or file from a grouped chat bubble persists reliably across page refreshes, chat reopens and devices, whether triggered from the media viewer, file viewer or Details media/files tabs.
Primary action: tap Delete in the viewer or Details item menu, then pick Delete for everyone or Delete for me.
Entry / exit: chat room grouped bubble -> AttachmentViewer / FileViewer -> ChoiceSheet, or Details -> Media / Files item menu -> ChoiceSheet.
States: optimistic hide with 5-second UndoBar; immediate flush on leaving the room or pagehide (with keepalive); error toast and rollback if the server rejects the change.
Data / failure: server route `/api/chat/attachment` updates `messages.attachments` (or deletes the empty row) for `everyone` and upserts `hidden_attachments` for `me`; pending keys stay in `localStorage` until confirmed so a quick reload never flashes deleted media back.
Not doing: no change to message bubble layout, multi-select bulk message delete UI, or view-once/timer media rules.
Files: docs/UIUX.md, src/lib/chatAttachments.ts, src/lib/chatAttachments.test.ts, src/app/api/chat/attachment/route.ts, src/app/chat/page.tsx, src/features/chat/SharedHistory.tsx, WORKLOG.md.

## 31. Brief: single-tap outside popup dismissal and product preview tap (2026-12-14)

Goal: tapping once anywhere outside any popup or tray closes it immediately without activating underlying buttons, and tapping the lifted product preview inside the product long-press ActionOverlay opens the product details page.
Primary action: tap outside any open popup/tray to close it in one tap, or tap the lifted product preview in ActionOverlay to navigate to `/product/[id]`.
Entry / exit: any popup/tray using outside-tap dismissal (`useOutsideDismiss`, `ProductMenu`, `Navbar`, dashboard products menu) and `ActionOverlay` on product cards; Escape and backdrop taps still close.
States: outside tap closes on first tap on both touch (including non-clickable areas on iOS) and mouse, swallowing the matching click; scrolling outside does not dismiss; `ActionOverlay` preview is interactive only when `onPreviewClick` is provided.
Data / failure: no reads or writes; pure client event handling and router navigation to `/product/[id]`.
Not doing: no change to popup visual styling, menu actions, or `ActionOverlay` preview non-interactivity on chat bubbles/comments/chat list.
Files: docs/UIUX.md, src/hooks/useOutsideDismiss.ts, src/components/ui/ActionOverlay.tsx, src/features/shop/ProductMenu.tsx, src/components/layout/Navbar.tsx, src/app/dashboard/products/page.tsx, WORKLOG.md.


## 43. Brief: product card store name removed and layout optimized (2026-12-17)

Goal: the long-press ActionOverlay preview of a product card looks like the reference image — a dark rounded surface with the product thumbnail, title, store name and price, no colored frame/outline around it.
Primary action: long-press a product card to open the preview overlay; tap the preview to open the product page.
Entry / exit: any product grid; tap backdrop or Escape to close; tap preview navigates to /product/[id].
States: preview shows thumbnail (sale badge / sold-out overlay as applicable), title, store name line, price; no outline or colored frame; rounded corners.
Data / failure: reads product fields (title, stores.name, price, compare_at_price, stock); no writes.
Not doing: no change to menu items, desktop 3-dot button, card layout, or swipe actions; preview keeps its existing badges and cart-button behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 76. Brief: split community buyers and use mutual-friend recommendations (2026-12-18)

Goal: show product purchasers in Friends and Others sections, and use one recommendation rule across profile suggestions and community purchases.
Primary action: browse purchases from mutual friends and accounts followed by at least two mutual friends.
Entry / exit: Community purchases tray or profile follow recommendations; existing close and follow controls remain.
States: empty sections are omitted; review loading, error and retry states remain available; eligible followers not followed back may appear.
Data / failure: a mutual friend follows the viewer back; recommended buyers must be followed by at least two such friends; blocks and private purchase visibility are respected.
Not doing: no changes to purchasing, follow actions, or recommendation eligibility outside these two surfaces.
Files: src/features/shop/CommunityPurchasesTray.tsx, src/features/shop/ProductMenu.tsx, src/lib/friendsBought.ts, src/lib/friendsBought.test.ts, src/features/profile/ProfileView.tsx, src/types/entities.ts, supabase/migrations/141_mutual_friend_recommendations.sql, docs/UIUX.md, WORKLOG.md.

## 77. Brief: match the community tray to the likes tray (2026-12-18)

Goal: style Community purchases like the reference likes tray, with a centered title, Friends and Others headings, profile rows and follow controls.
Primary action: review a purchaser or follow an eligible mutual recommendation.
Entry / exit: open Community purchases from a product menu; close with the X, backdrop or sheet gesture.
States: friend rows show current follow state; Others rows can be followed; reviews keep loading, empty and retry states.
Data / failure: follow changes use the shared follow helper and confirmed unfollows; failed changes restore the previous state and show an error.
Not doing: no changes to buyer eligibility, review content or global likes tray styling.
Files: src/features/shop/CommunityPurchasesTray.tsx, docs/UIUX.md, WORKLOG.md.

## 60. Brief: tune card price and single-line title (2026-12-17)

Goal: slightly enlarge the selling price, keep the discount proportionally smaller, and truncate long product names with an ellipsis.
Primary action: open a product card to view details.
Entry / exit: same product grids and routes; no navigation change.
States: selling price scales slightly above title size; percentage is about two-thirds its size; long titles end with an ellipsis on one line.
Data / failure: no data or action changes; text sizing and truncation only.
Not doing: no change to card radius, thumbnail shape, price content, stock, rating, saving, cart or swipe behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 59. Brief: match card and thumbnail radius to the reference (2026-12-17)

Goal: use the reference's 24px corner shape on both the card edge and the taller thumbnail.
Primary action: open a product card to view details.
Entry / exit: same product grids and routes; no navigation change.
States: card and thumbnail share a 24px radius; thumbnail keeps the taller 0.85 aspect ratio.
Data / failure: no data or action changes; radius only.
Not doing: no skeleton, typography, price, badge, avatar, swipe or grid changes.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 57. Brief: match card frame and taller photo to reference (2026-12-17)

Goal: give product cards the visibly rounded outer corners and taller product photo shown in the reference.
Primary action: open a product card to view details.
Entry / exit: same product grids and routes; no navigation change.
States: outer card uses 32px corners; photo and skeleton use a taller 0.85 aspect ratio with 24px photo corners.
Data / failure: no data or action changes; dimensions and corner radius only.
Not doing: no changes to card text, price, badges, avatar sizing, image crop mode, swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 58. Brief: match outer and thumbnail corners (2026-12-17)

Goal: use the same rounded corner radius on the product card edge and its taller thumbnail, matching the supplied image.
Primary action: open a product card to view details.
Entry / exit: same product grids and routes; no navigation change.
States: card edge and photo use identical 28px radii; photo keeps its taller 0.85 aspect ratio.
Data / failure: no data or action changes; card radius and photo shape only.
Not doing: no skeleton changes, text, price, badge, avatar, swipe or grid behavior changes.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 52. Brief: align product avatars and sale price badge (2026-12-17)

Goal: match buyer avatar height to the low-stock pill and show the struck-through original price on the thumbnail instead of a discount percentage.
Primary action: open a product card to view its details.
Entry / exit: same product grids and routes; no navigation change.
States: buyer avatars match the stock-pill height across breakpoints; sale thumbnail badge shows the original price crossed out; selling price remains beside the title-sized row.
Data / failure: use the existing product price, compare price, stock and followed-buyer data; no query or action changes.
Not doing: no change to product saving, ratings, cart, image swipe or long-press preview.
Files: src/features/shop/ProductCard.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 56. Brief: restore title size and match price to it (2026-12-17)

Goal: restore the product title's previous responsive size and make the selling price match it.
Primary action: open a product card to view details.
Entry / exit: same product grids and routes; no navigation change.
States: product title returns to its prior 16px–56px responsive scale; selling price uses that exact scale and discount pill matches its height.
Data / failure: no data or action changes; typography only.
Not doing: no changes to the card radius, sale percentage, original-price visibility, stock, rating, cart or image swipe.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 55. Brief: match product card corner radius to reference (2026-12-17)

Goal: match the product card and photo corner rounding to the supplied reference.
Primary action: open a product card to view details.
Entry / exit: same product grids and routes; no navigation change.
States: card frame, square photo and loading skeleton use consistent 24px rounded corners on phones, tablets and desktop.
Data / failure: no data or action changes; corner radius only.
Not doing: no changes to card size, content, image crop, swipe, actions or grid behavior.
Files: src/features/shop/ProductCard.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 54. Brief: place a size-matched sale pill beside selling price (2026-12-17)

Goal: show the discount beside the selling price, matching its height, and keep the row fitted to phone, tablet and desktop cards.
Primary action: open a product card or its long-press preview.
Entry / exit: same product grids, preview and routes; no navigation change.
States: no percentage or original price on thumbnails; discount pill sits beside selling price in card and preview at the same text size/height; title and card price scale together for narrow cards.
Data / failure: use the existing price and compare-price fields; no query or action changes.
Not doing: no changes to saving, stock/rating, cart, image swipe or long-press actions.
Files: src/features/shop/ProductCard.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 53. Brief: hide original prices on cards and previews (2026-12-17)

Goal: remove the struck-through original price from product cards and their long-press previews.
Primary action: open a product card or its long-press preview to see the selling price.
Entry / exit: same product grids, preview and routes; no navigation change.
States: card shows only the selling price; preview keeps its selling price; no compare-price badge or text.
Data / failure: no data or action changes; hide compare-price presentation only.
Not doing: no changes to selling-price typography, stock, rating, avatars, cart or swipe behavior.
Files: src/features/shop/ProductCard.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 51. Brief: match selling price to product title size (2026-12-17)

Goal: render the current selling price at the same responsive font size as the product title.
Primary action: open a product card to view its details.
Entry / exit: same product grids and routes; no navigation change.
States: selling price and title share identical responsive type; a discounted original price remains smaller and beside it.
Data / failure: no data or action changes; typography only.
Not doing: no changes to product-page prices, saving, stock/rating, cart, image swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 50. Brief: fix product prices at small fixed sizes (2026-12-17)

Goal: make the product card selling and original prices visibly smaller so the pair fits side by side.
Primary action: open a product card to view its details.
Entry / exit: same product grids and routes; no navigation change.
States: fixed 10px selling price and 8px original price at every viewport; the sale pair stays on one line.
Data / failure: no data or action changes; price text size only.
Not doing: no changes to product-page prices, saving, stock/rating, cart, image swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 49. Brief: let card price size utilities take effect (2026-12-17)

Goal: make the smaller current and original price sizes actually apply on product cards.
Primary action: open a product card to view its details.
Entry / exit: same product grids and routes; no navigation change.
States: sale pair stays side by side with explicit small phone sizes and capped desktop sizes; numerals stay tabular.
Data / failure: no data or action changes; remove the shared numeric size override from card price text.
Not doing: no changes to product-page prices, saving, stock/rating, cart, image swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 48. Brief: set explicit small mobile price sizes (2026-12-17)

Goal: make the discounted price pair visibly smaller and prevent its original price from clipping on phones.
Primary action: open the product card to view its details.
Entry / exit: same product grids and routes; no navigation change.
States: fixed smaller phone sizes for current and original prices; larger card-relative sizes are capped on tablet and desktop; both values stay on one line.
Data / failure: no data or action changes; price presentation only.
Not doing: no change to product saving, stock/rating, cart, image swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 33. Brief: portrait sticky purchase and checkout rows (2026-12-15)

Goal: keep the product purchase, cart checkout and checkout place-order actions reachable in mobile and iPad portrait views.
Primary action: tap Add to cart / Buy now, Checkout, or Place order in the row pinned under the app top bar.
Entry / exit: product, cart and checkout pages; rows stay in normal page flow on desktop and landscape.
States: existing disabled and loading states; glass row surface in light and dark modes; product row has a square outer bar with pill buttons.
Data / failure: no reads or writes change; sticky and glass styling apply only to coarse-pointer portrait viewports up to 1024px.
Not doing: no change to desktop layout, button copy, actions, price display, or bottom navigation.
Files: src/app/product/[id]/page.tsx, src/app/cart/page.tsx, src/app/checkout/page.tsx, src/app/globals.css, docs/UIUX.md, docs/VIEWOPT.md.

## 33. Brief: product cover leads the card swipe (2026-12-16)

Goal: a product's cover photo (first uploaded image) is the first photo shown on its card, and swiping moves from it through the variation photos.
Primary action: swipe the card photo horizontally to change variation; tap still opens the product.
Entry / exit: product cards on home, explore, store, related and suggestion rails; unchanged.
States: cover slide shows the base product price and card state; variation slides keep their own price, stock and add-to-cart option; a single photo keeps the static image.
Data / failure: no reads or writes change; a variation that repeats the cover photo is skipped, and with no cover the first variation leads.
Not doing: no new upload field, no change to the product page gallery, variation order, photo styling or card layout.
Files: src/features/shop/ProductCard.tsx, src/lib/format.ts, src/lib/format.test.ts, docs/UIUX.md, WORKLOG.md.

## 34. Brief: action bars stay stuck and share one design (2026-12-16)

Goal: on phones in portrait, the product, cart checkout and checkout place-order rows keep their natural in-flow spots (product: below the stock count and above the delivery cards; cart: below the items before recommendations; checkout: below the order summary) and stick under the top bar for the rest of the page, with the product bar never unsticking part way down.
Primary action: Add to cart / Buy now, Checkout, or Place order in the glass band under the top bar.
Entry / exit: product `/product/[id]`, cart `/cart`, checkout `/checkout`; no navigation changes.
States: existing disabled, added, placing and out-of-stock states; light and dark glass band; secondary Add to cart is a ghost pill, primary actions use `ui-btn`.
Data / failure: no reads or writes change; on portrait touch up to 1024px the product bar pins with `position: fixed` under `--topbar-h` once its wrapper reaches the top bar, with a wrapper height placeholder; cart/checkout bars use CSS sticky in their page containers; portrait tablets get 2rem inner padding.
Not doing: no change to mobile/portrait bars or the cart/checkout desktop summary cards; desktop product keeps its original two-button row (brief 36), not the navy price bar.
Files: src/app/product/[id]/page.tsx, src/app/cart/page.tsx, src/app/checkout/page.tsx, src/app/globals.css, docs/UIUX.md, docs/VIEWOPT.md, WORKLOG.md.

## 35. Brief: undo bulk product actions (2026-12-16)

Goal: undo the last bulk action (publish, drafts, category, price, stock or delete) from the selection bar without reselecting products.
Primary action: tap Undo in the bulk action bar; the previous values (or deleted products and their variations) are restored.
Entry / exit: `/dashboard/products` after selecting products; the bar stays visible after an action, and Clear or Dismiss closes it and drops the undo.
States: Undo disabled while no action is available or while restoring; busy feedback; success toast "Undone"; failure keeps the undo available with a plain retry message.
Data / failure: product updates restore snapshots per product; delete snapshots full product rows and variations and re-inserts them; a failed restore reports "Could not undo. Please try again."
Not doing: no persistent undo history across reloads, no undo for single-row edit/duplicate, no change to selection checkboxes or product row layout.
Files: src/app/dashboard/products/page.tsx, docs/UIUX.md, WORKLOG.md.

## 36. Brief: desktop buy rows restored to the original layout (2026-12-16)

Goal: desktop shows the original purchase rows instead of the mobile-matched bar design; only portrait touch views use the redesigned sticky bands.
Primary action: Add to cart / Buy now on desktop product, Checkout on desktop cart, Place order on desktop checkout.
Entry / exit: product `/product/[id]`, cart `/cart`, checkout `/checkout`; no navigation changes.
States: existing disabled, added, placing and out-of-stock states; desktop product returns to two side-by-side pill buttons (outline Add to cart, black Buy now) in the buy box; cart and checkout desktop keep their sticky summary cards and buttons.
Data / failure: no reads or writes change; the mobile glass bars are unchanged and desktop product no longer shows the navy price bar.
Not doing: no change to mobile/portrait bars, button copy, actions, price data, or the cart/checkout desktop summary cards.
Files: src/app/product/[id]/page.tsx, docs/UIUX.md, docs/VIEWOPT.md, WORKLOG.md.

## 37. Brief: loading skeletons match the updated action rows (2026-12-16)

Goal: product, cart and checkout loading screens mirror the current in-flow, sticky action rows on every view and while resizing.
Primary action: wait for the page to load; the skeletons show the same price block and action pills as the real rows.
Entry / exit: `/product/[id]`, `/cart`, `/checkout` initial loading states; unchanged routing.
States: loading only; product skeleton shows the glass mobile bar in the buy box below the stock row plus the desktop two-button grid, cart and checkout show the mobile summary bar after the items or order summary, and no fixed bottom bar remains.
Data / failure: no reads or writes; skeleton placeholders only, with no counts or prices shown while loading.
Not doing: no change to the real pages, loading routes, other skeletons, or SKU/description skeleton content.
Files: src/components/ui/PageSkeletons.tsx, docs/UIUX.md, docs/VIEWOPT.md, WORKLOG.md.

## 38. Brief: fit details and a readable size chart (2026-12-17)

Goal: imported clothing shows its material, fit, stretch, care and model notes plus a size chart that is easy to scan on a product page.
Primary action: read the description, then compare the size chart before choosing a variation.
Entry / exit: product `/product/[id]`, Description tab; no routing change.
States: products with fit tags show a "Material & fit" block; products with a size guide show one row per size; products without either keep the current description only.
Data / failure: reads the existing `tags` key:value entries and `size_guide`; no new reads or writes, and missing values are hidden rather than shown blank.
Not doing: no new database columns, no fit calculator, no change to variation selection, pricing, gallery or delivery content.
Files: src/app/product/[id]/page.tsx, docs/UIUX.md, WORKLOG.md.

## 39. Brief: import history with bulk product management (2026-12-17)

Goal: a seller can see every past import and remove or manage the products it brought in without hunting through the Products page.
Primary action: open Import history, pick an import, select its products, then Delete or move them to Publish/Drafts.
Entry / exit: `/dashboard/import` gets a third tab next to CSV Upload and Direct Connect; returning to CSV keeps the existing flow.
States: loading, empty ("No imports yet"), failed import, import with zero linked products, selected count, working and success/error notes; older imports without row links fall back to products created in the job's time window.
Data / failure: reads `import_jobs` and `import_rows`; new imports write one `import_rows` link per saved product; bulk actions update or delete selected products and their variations, with a confirmation before delete and an inline error if the database refuses.
Not doing: no API connection history, no store-settings import, no persistent undo, no change to the existing CSV mapping or Products page bulk bar.
Files: src/app/dashboard/import/page.tsx, src/app/product/[id]/page.tsx, docs/UIUX.md, WORKLOG.md.

## 40. Brief: product card redesign and friends-bought community row (2026-12-17)

Goal: product cards read cleanly at a glance and show which followed shoppers bought the product, with a one-tap cart action.
Primary action: scan photo, discount, title, stock/rating, price; tap the cart icon beside friends' avatars to add the product.
Entry / exit: home, explore, store, related and suggestion grids (unchanged); long-press preview keeps its menu.
States: discounted pill top-left, sold out overlay, limited stock label only when stock is at or under the product's low threshold (orange label from the product page, no box icon), rating or store line, sale compare price, friends row only when a followed buyer exists, cart icon hidden when sold out; no like button on the thumbnail.
Data / failure: batched product_friends_bought RPC returns followed buyers' public profile fields and total buyer count; failure hides the friends row, card still renders.
Not doing: no like button, no profile story ring on buyer avatars, no following-change refresh until reload, no change to swipe or long-press actions.
Files: src/features/shop/ProductCard.tsx, src/lib/friendsBought.ts, src/lib/friendsBought.test.ts, src/components/ui/PageSkeletons.tsx, supabase/migrations/139_friends_bought.sql, docs/UIUX.md, WORKLOG.md.

## 41. Brief: product cards match the reference and friends-bought is follow-only (2026-12-17)

Goal: square product photos, card typography, spacing and row order match the reference image, and the community row counts only people the signed in shopper follows (max 3 avatars, "+N" beyond that).
Primary action: scan photo, discount, title, stock/rating, price, followed buyers' avatars; tap the cart icon beside them to add the product.
Entry / exit: same product grids; long-press preview unchanged (no outline, rounded).
States: square product photo with reference-sized title, stock/rating, price and comparison price; limited-stock label uses the first in-stock option like the product page (products with variants no longer look unstocked), hidden when above threshold or sold out; store name line removed from the card; followed-buyer row shows only when at least one followed buyer purchased, cart icon only there and not when sold out. Long-press preview has rounded corners and no colored frame.
Data / failure: migration 140 reshapes product_friends_bought to return followed buyers' public profile fields only (no all-buyer count); RPC failure hides the row.
Not doing: no like button, no buyer story ring, no live follow-change refresh until reload, no change to swipe or long-press actions.
Files: src/features/shop/ProductCard.tsx, src/lib/friendsBought.ts, src/lib/friendsBought.test.ts, src/components/ui/PageSkeletons.tsx, supabase/migrations/140_friends_bought_followed_only.sql, docs/UIUX.md, WORKLOG.md.

## 42. Brief: media bubbles, story editing and chat media viewer (2026-12-17)

Goal: make captions and attached chat media read as one spaced bubble, let people edit story media before posting, and keep chat media viewers above app navigation.
Primary action: post the edited story, or close the media viewer after viewing.
Entry / exit: choose media for a chat message or story; Escape/back and the viewer back button close the media layer.
States: existing upload progress and failure feedback; photo/video edit controls; viewer chrome respects safe areas and remains above the app bar.
Data / failure: story upload happens after editing and refreshes stories on success; a failure keeps the existing retry/error path.
Not doing: changing story audience, publishing, message send behavior, or viewer actions.
Files: src/features/chat/MessageBubble.tsx, src/features/chat/OutboxBubble.tsx, src/features/chat/media/AttachmentViewer.tsx, src/features/chat/media/FileViewer.tsx, src/features/stories/useStoryUpload.tsx, src/app/chat/page.tsx, WORKLOG.md.
## 44. Brief: mobile product long-press preview (2026-12-17)

Goal: make a touch long-press on a product card match the supplied phone reference.
Primary action: tap the lifted preview to open product details, or choose an action from the menu.
Entry / exit: product cards on touch phones and tablets; tap outside or press Escape to close.
States: blurred dark backdrop, rounded product preview with photo/title/store/prominent price, and dark rounded action rows including danger styling.
Data / failure: uses the current card product and store fields; actions and their existing feedback remain unchanged.
Not doing: no changes to desktop card controls, product page, menu actions, or other long-press overlays.
Files: src/features/shop/ProductCard.tsx, src/features/shop/ProductMenu.tsx, src/components/ui/ActionOverlay.tsx, docs/UIUX.md, WORKLOG.md.

## 45. Brief: responsive product cards match the reference (2026-12-17)

Goal: product cards match the supplied reference and remain readable without splitting labels or prices at every device width.
Primary action: open a product from its card; save it, swipe its photos or add it to cart using the existing controls.
Entry / exit: home, explore, store, related and suggestion product grids; routes and card navigation remain unchanged.
States: responsive square photo, discount and save controls, title, single-line stock/rating chips, sale price, buyer avatars and matching loading skeleton; stock chip has no box icon.
Data / failure: use current product, rating, stock and followed-buyer data; save uses the existing product save action and its login/error behavior.
Not doing: no product query, stock threshold, swipe, cart or buyer-count logic changes.
Files: src/features/shop/ProductCard.tsx, src/features/shop/ProductGrid.tsx, src/features/shop/SaveProduct.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 46. Brief: keep product card prices on one line (2026-12-17)

Goal: remove the save heart from product thumbnails and keep discounted current and original prices beside each other at every card width.
Primary action: open a product card; product saving remains available from its product page.
Entry / exit: same product grids and routes; no navigation change.
States: sale price pair stays on one line with responsive text sizing; titles, stock labels and ratings remain readable without splitting individual words; loading card has no thumbnail heart.
Data / failure: no data or action changes; card and skeleton layout only.
Not doing: no change to product-page saving, stock, rating, cart, image swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, src/components/ui/PageSkeletons.tsx, docs/UIUX.md, WORKLOG.md.

## 47. Brief: reduce product card price type (2026-12-17)

Goal: shrink current and original product prices so discounted values stay beside each other and fit narrow cards.
Primary action: open a product card to view its details.
Entry / exit: same product grids and routes; no navigation change.
States: current and struck-through original prices use smaller responsive type on a single line; the thumbnail remains without a save heart.
Data / failure: no data or action changes; price presentation only.
Not doing: no changes to product saving, title, stock/rating, cart, image swipe or grid behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 61. Brief: restore compact desktop product cards (2026-12-18)

Goal: restore the previous compact desktop product card width and grid density.
Primary action: browse and open product cards.
Entry / exit: same product grids and routes; no navigation change.
States: desktop uses auto-filled 200px columns with 16px gaps and square thumbnails; phone layout retains two masonry columns and taller thumbnails.
Data / failure: no data or action changes; responsive layout only.
Not doing: no change to card text, prices, badges, actions or loading skeletons.
Files: src/features/shop/ProductGrid.tsx, src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 62. Brief: tighten product card corners and glass pills (2026-12-18)

Goal: match product card corner rounding to the Deals row and style stock and rating labels as compact glass pills.
Primary action: browse product cards and open a product.
Entry / exit: same product grids and routes; no navigation change.
States: product card and thumbnail use 16px corners; stock pill uses red text; rating pill includes the rounded yellow star; both pills fit their contents with a glass surface.
Data / failure: no data or action changes; presentation only.
Not doing: no changes to loading skeletons, prices, product actions or Deals row cards.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 63. Brief: simplify desktop product card details (2026-12-18)

Goal: make desktop product cards show only the product name and selling price with its discount percentage.
Primary action: open a product card.
Entry / exit: same product grids and routes; no navigation change.
States: desktop hides stock/rating and buyer details; name and price align flush with the thumbnail edges; mobile details remain unchanged.
Data / failure: no data or action changes; desktop presentation only.
Not doing: no change to the desktop grid, mobile cards, product actions or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 64. Brief: keep product card pills compact and aligned (2026-12-18)

Goal: keep the limited stock and rating glass pills on one row across phone widths and tighten product detail spacing.
Primary action: browse product cards and open a product.
Entry / exit: same product grids and routes; no navigation change.
States: pills stay side by side with responsive text sizing, translucent backgrounds, light blur and tighter corners; detail inset and row spacing are reduced.
Data / failure: no data or action changes; presentation only.
Not doing: no change to desktop's title-and-price layout, product actions, desktop grid or skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 65. Brief: inset desktop product card details (2026-12-18)

Goal: give desktop product names and prices comfortable space from the card edges.
Primary action: browse and open a product card.
Entry / exit: same product grids and routes; no navigation change.
States: desktop title and price share a 12px horizontal inset; phone card inset is unchanged.
Data / failure: no data or action changes; desktop spacing only.
Not doing: no changes to card size, grid, mobile details, imagery or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 66. Brief: remove product thumbnail pagination dots (2026-12-18)

Goal: remove the horizontal pagination dots shown over product thumbnails.
Primary action: swipe a product thumbnail to view its other images.
Entry / exit: same product cards and routes; no navigation change.
States: thumbnail has no pagination dots at any viewport; image swipe still changes the active photo.
Data / failure: no data or action changes; thumbnail presentation only.
Not doing: no changes to image swipe behavior, card details, grid or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 67. Brief: tighten product pill and avatar spacing (2026-12-18)

Goal: size stock and rating pills close to their text while slightly increasing text and side padding.
Primary action: browse product cards and open a product.
Entry / exit: same product grids and routes; no navigation change.
States: pills use content-sized height; title-to-pill and pill-to-price gaps shrink; the avatar bottom inset shrinks while thumbnail-to-title and price-to-avatar gaps stay unchanged.
Data / failure: no data or action changes; presentation only.
Not doing: no changes to pill row behavior, desktop layout, product data or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 68. Brief: restore taller desktop product thumbnails (2026-12-18)

Goal: restore the taller 0.85-ratio product thumbnail on desktop.
Primary action: browse product cards and open a product.
Entry / exit: same product grids and routes; no navigation change.
States: product thumbnails keep the 0.85 ratio on phone, tablet and desktop.
Data / failure: no data or action changes; image sizing only.
Not doing: no changes to desktop grid dimensions, product details, card spacing or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 69. Brief: align pill text with product details (2026-12-18)

Goal: align the first pill's text with the title and price text in product cards.
Primary action: browse product cards and open a product.
Entry / exit: same product grids and routes; no navigation change.
States: the mobile stock/rating row shifts left by the pill's inner text padding; pill size and vertical spacing stay unchanged.
Data / failure: no data or action changes; horizontal alignment only.
Not doing: no changes to desktop card details, pill styling, swipe behavior or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 70. Brief: increase desktop thumbnail height (2026-12-18)

Goal: make desktop product thumbnails visibly taller.
Primary action: browse product cards and open a product.
Entry / exit: same product grids and routes; no navigation change.
States: desktop thumbnail uses a non-shrinking 3:4 aspect ratio; phone thumbnail keeps its current 0.85 ratio.
Data / failure: no data or action changes; image sizing only.
Not doing: no changes to grid width, card details, mobile ratio or loading skeletons.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 71. Brief: use rounded rating stars throughout the app (2026-12-18)

Goal: match the supplied rounded star shape consistently wherever product ratings appear.
Primary action: read and submit product ratings.
Entry / exit: same review screens, product cards and rating summaries; no navigation change.
States: product cards, read-only ratings, review summaries and dashboard review rows share one rounded five-point star path.
Data / failure: no data or action changes; icon presentation only.
Not doing: no changes to rating values, colors, review behavior or non-rating star symbols.
Files: src/components/ui/icons.tsx, src/components/ui/Stars.tsx, src/features/shop/ProductCard.tsx, src/app/dashboard/reviews/page.tsx, docs/UIUX.md, WORKLOG.md.

## 72. Brief: give product pills clear edge spacing (2026-12-18)

Goal: align pill text with card details while keeping the pill borders off both the text and card edge.
Primary action: browse product cards.
Entry / exit: same product grids and routes; no navigation change.
States: stock and rating pills use tighter horizontal padding and a small edge gap; their text remains aligned with the other detail rows.
Data / failure: no data or action changes; pill spacing only.
Not doing: no changes to desktop details, vertical spacing, pill colors or rating behavior.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 73. Brief: align product previews and add community purchase tray (2026-12-18)

Goal: align long-press product previews by grid column, match their surface to the product card, and let buyers browse followed friends' purchases and reviews.
Primary action: tap the friends-bought row under Copy link to open the community tray.
Entry / exit: product action menu or long press; close the tray or backdrop to return to the menu/card.
States: previews align left, center or right by card position; tray handles loading, reviews, no reviews, empty and retry states across touch and desktop views.
Data / failure: reads followed buyers through the existing RPC and their product reviews; review lookup failures offer retry without hiding friend rows.
Not doing: no order or purchase changes, new database access paths or changes to other product actions.
Files: src/features/shop/ProductCard.tsx, src/features/shop/ProductMenu.tsx, src/features/shop/CommunityPurchasesTray.tsx, src/components/ui/ActionOverlay.tsx, src/components/ui/PopRow.tsx, src/types/ui.ts, docs/UIUX.md, WORKLOG.md.

## 74. Brief: name the buyer tray Community and retain touch backdrop blur (2026-12-18)

Goal: use the concise Community label for the product menu entry and buyer tray, with the background remaining blurred while the tray is open on phones and touch tablets.
Primary action: tap Community in a product action menu to inspect followed buyers and their reviews.
Entry / exit: product action menu; close the tray or tap its backdrop to return.
States: the tray backdrop stays dimmed and blurred on coarse-pointer devices; desktop keeps the existing backdrop treatment.
Data / failure: existing followed-buyer and review loading, empty, and retry states are unchanged.
Not doing: no changes to buyer data, review behavior, or other menu actions.
Files: src/features/shop/ProductMenu.tsx, src/features/shop/CommunityPurchasesTray.tsx, src/components/ui/BottomSheet.tsx, src/app/globals.css, docs/UIUX.md, WORKLOG.md.

## 75. Brief: align and slightly enlarge product detail pills (2026-12-18)

Goal: align both pill contents with the product title and price while slightly enlarging the stock and rating pills.
Primary action: scan stock and rating details on a product card.
Entry / exit: product card grids across phone and tablet views; no interaction change.
States: stock text and the rating star share the same left content alignment; existing no-wrap behavior remains.
Data / failure: no data or behavior changes.
Not doing: no change to product name, price, or their vertical spacing.
Files: src/features/shop/ProductCard.tsx, docs/UIUX.md, WORKLOG.md.

## 78. Brief: translucent system menus

Goal: give system menu popups the translucent finish of the Parrel top bar.
Primary action: select an existing menu item.
Entry / exit: existing menu triggers, outside tap and Escape retain their behavior.
States: light and dark menus show blurred content behind their surfaces on all devices.
Data / failure: existing menu content and actions remain unchanged.
Not doing: no navigation, data, layout or interaction changes.
Files: src/app/globals.css, docs/UIUX.md, WORKLOG.md.

## 79. Brief: compact community review rows

Goal: make Community purchases easier to scan and open in full.
Primary action: tap the review text to open its full review on the product.
Entry / exit: existing Community purchases tray; the product review sheet shows the selected review.
States: avatar and username share a header, a single star rating pill precedes one truncated review line, and existing loading and retry states remain.
Data / failure: use the existing review and follow data, with the selected review ID for navigation.
Not doing: no changes to review writing, follow behavior or other trays.
Files: src/features/shop/CommunityPurchasesTray.tsx, src/features/shop/Reviews.tsx, docs/UIUX.md, WORKLOG.md.

## 80. Brief: unify translucent popup menus

Goal: give product and system menus the active theme's top-bar glass appearance.
Primary action: choose an existing menu option.
Entry / exit: retain existing menu triggers and dismissal behavior.
States: light and dark menus use the shared glass surface with readable text and active rows.
Data / failure: menu actions and their existing feedback remain unchanged.
Not doing: no changes to previews, navigation or menu contents.
Files: src/components/ui/ActionOverlay.tsx, src/components/ui/DropdownSelect.tsx, src/components/layout/Navbar.tsx, docs/UIUX.md, WORKLOG.md.

## 81. Brief: single-tap product menu interactions

Goal: dismiss or use a product long-press menu on the first tap.
Primary action: tap a menu option or the background once.
Entry / exit: hold a product card; tap outside to dismiss or choose an action.
States: the opening hold is consumed, and subsequent taps reach the overlay.
Data / failure: existing actions and feedback remain unchanged.
Not doing: no changes to product data or menu appearance.
Files: src/hooks/useLongPress.ts, src/components/ui/PopRow.tsx, docs/UIUX.md, WORKLOG.md.

## 82. Brief: two-line community review rows

Goal: make Community purchases review rows read as rating, title, then description.
Primary action: tap the review area to open its full review on the product.
Entry / exit: existing Community purchases tray; the product review sheet shows the selected review.
States: the rating pill's star and the description sit on the username's left edge (the pill shifted left by its 6px inner inset), and the username, title and description keep the same ~7px gap (the title row pulled up 6px), with existing loading and retry states unchanged.
Data / failure: existing review data only; a title-less review shows the pill with the description below.
Not doing: no changes to review writing, follow behavior or other trays.
Files: src/features/shop/CommunityPurchasesTray.tsx, docs/UIUX.md, WORKLOG.md.

## 83. Brief: slimmer stock and rating pills

Goal: make the product card stock/rating pills and the community tray rating pill slightly shorter without shrinking their text.
Primary action: read stock and rating details on product cards and community purchase rows.
Entry / exit: product card grids and the Community purchases tray; no interaction change.
States: pill text and star size are unchanged; only vertical padding is reduced from 4px to 2px.
Data / failure: no data or behavior changes.
Not doing: no change to horizontal padding, pill colors, alignment, spacing between rows, or the loading skeletons.
Files: src/features/shop/ProductCard.tsx, src/features/shop/CommunityPurchasesTray.tsx, docs/UIUX.md, WORKLOG.md.

## 84. Brief: theme-colored active explore tabs

Goal: active Explore tabs use the current theme's accent colour instead of the inverted black/white pill.
Primary action: tap a main pill (Shop, Posts, Stores, People) or a desktop section tab to switch.
Entry / exit: `/explore`; no navigation change.
States: active main pills and desktop section tabs use `--accent` (burgundy in light, pink in dark) with a white label; inactive tabs and pager dots keep their behaviour.
Data / failure: no reads or writes; colour tokens only.
Not doing: no change to tab layout, labels, content, search or other pages.
Files: src/app/explore/page.tsx, docs/UIUX.md, WORKLOG.md.

## 85. Brief: top-aligned community review rows without hover underline

Goal: align the reviewer's username top edge with the profile picture and remove mouse-hover underlines from usernames and reviews.
Primary action: read a friend's review and optionally open the username or review.
Entry / exit: existing Community purchases tray; opening a username or review still navigates and closes the tray.
States: the username, rating/title row and description shift up 10px as one block beside the avatar, preserving their internal gaps; the follow pill stays centred with the avatar.
Data / failure: no data or behavior changes; existing loading, no-review and retry states remain.
Not doing: no changes to follow behavior, review writing, tray chrome or other trays.
Files: src/features/shop/CommunityPurchasesTray.tsx, docs/UIUX.md, WORKLOG.md.

## 86. Brief: keep community review text clear of the follow button

Goal: keep Community purchases review text (username, rating/title, description) clear of the follow button.
Primary action: read a friend's review and optionally open the username or review, or toggle follow.
Entry / exit: existing Community purchases tray; opening a username or review still navigates and closes the tray.
States: the review content block reserves the follow button's column as its right margin (88px while showing Follow, 44px while showing the tick), and the description stays a single truncated line ending in "…".
Data / failure: no data or behavior changes; existing loading, no-review, error and retry states remain.
Not doing: no changes to follow behavior, row layout, typography, tray chrome or other trays.
Files: src/features/shop/CommunityPurchasesTray.tsx, docs/UIUX.md, WORKLOG.md.

## 87. Brief: product visit store icon and video preview menus

Goal: the product menu's Visit store row matches the profile page's storefront icon, and the post video preview's menus open playback directly with no title lines and a mute control in the cleared display pill.
Primary action: open the product menu, press the 3-dot button or long-press a video to open Playback, and toggle mute from the cleared display pill.
Entry / exit: product card/page menu, and the full-screen post media viewer; tapping outside or Escape closes the popup, and the pill stays while the display is cleared.
States: Visit store shows the storefront icon; the 3-dot sheet has no title; long-pressing a video opens Playback instead of the old Options sheet; the cleared display pill shows pause/play, speed and mute icons in that order; muted and unmuted speaker states are shown.
Data / failure: no data or write changes; existing mute preference and playback controls stay the same.
Not doing: no change to other menu rows, product/store behavior, viewer gestures, side-hold 2x speed, or the Playback sheet's own options.
Files: src/features/shop/ProductMenu.tsx, src/components/media/MediaViewer.tsx, docs/UIUX.md, WORKLOG.md.

## 88. Brief: clearer video scroll controls and rounder playback shapes

Goal: align the cleared display dock controls with the engagement dock's button row, and make the Playback sheet buttons and playback icons rounder.
Primary action: open a video in the post media viewer, press the 3-dot menu or long-press to open Playback, and use the cleared display dock controls.
Entry / exit: full-screen post video viewer and its Playback sheet; clearing or exiting the display keeps the same dock height and gestures.
States: the cleared display close button and pause/speed/mute pill sit on the engagement buttons' vertical centre; Playback sheet rows are pill-rounded, the Speed icon uses rounded triangles, Clear display corners are softer, and the 3-dot Playback row uses a rounder rounded-triangle icon.
Data / failure: no data or write changes; existing playback, mute and clear-display behaviour stays the same.
Not doing: no change to dock height, button order, other menu icons, viewer gestures or side-hold 2x speed.
Files: src/components/media/MediaViewer.tsx, src/components/media/PlaybackSheet.tsx, docs/UIUX.md, WORKLOG.md.

## 89. Brief: refresh Community row when the product menu opens

Goal: the Community row appears in product menus whenever a friend or eligible friend-of-friend has purchased the product, including after follows or purchases made in the same session and after a failed lookup.
Primary action: open the product card or product page menu (3-dot or long press) and see the Community row, then open the Community purchases tray.
Entry / exit: existing product menu on cards and the product page; opening or closing the menu stays unchanged, and the tray still opens from the Community row.
States: cached results show immediately; while the menu is open, a refreshed lookup may add the Community row in place or leave the menu unchanged when there are no buyers or the lookup fails.
Data / failure: the product_friends_bought RPC runs again when the menu opens and is treated as a read-only call; failed lookups are not cached and retry on the next mount or open.
Not doing: no changes to who qualifies as a friend or buyer, the Community tray, other menu rows or the database function.
Files: src/features/shop/ProductMenu.tsx, src/lib/friendsBought.ts, src/lib/sessionCache.ts, docs/UIUX.md, WORKLOG.md.

## 90. Brief: friend-only Community row on every product card popup

Goal: every product card popup shows a Community row with friends' avatars only when at least one friend has bought the product, and hides it when no friend has bought it.
Primary action: open a product card menu (3-dot on desktop, long press on touch) or the product page menu and tap Community.
Entry / exit: existing product card grids and product page; the menu and tray open and close as before.
States: cached buyers show immediately while every mounted card refreshes in the background; the Community row appears only when a mutual friend (`buyer_group = "friend"`) purchased, stays hidden when only friends-of-friends or no one purchased, and retries after a failed lookup; follow changes refresh mounted cards.
Data / failure: the existing batched, read-only product_friends_bought RPC refreshes on mount and on menu open; popup avatars and count use friends only, and the tray keeps its Friends and Others sections.
Not doing: no change to who qualifies as a friend or buyer, the database function, the tray sections, or other menu rows.
Files: src/features/shop/ProductMenu.tsx, src/lib/friendsBought.ts, src/lib/social.ts, src/lib/friendsBought.test.ts, docs/UIUX.md, WORKLOG.md.

## 91. Brief: fashion-adjacent shop categories

Goal: let shoppers and sellers browse and tag clothing- and fashion-related categories shown on the reference store (curve, lingerie and sleep, bags, sports, toys, office).
Primary action: pick a category tab on the home or explore shop pages, or select one in the product form.
Entry / exit: existing category pills, dropdowns and store filters render the new categories; navigation is unchanged.
States: new categories show as normal pills and options, and their empty feeds use the existing empty states.
Data / failure: category entries live in `src/lib/categories.ts`; no data migration or new failure path.
Not doing: no non-fashion categories (home, electronics, pets, appliances), no layout or skeleton changes, no change to existing category keys.
Files: src/lib/categories.ts, docs/UIUX.md, WORKLOG.md.

## 92. Brief: three product cards per row on wide phones and centered grids

Goal: show three product cards per row from 640px up instead of two oversized ones, and center desktop product grids when the row can't hold another card.
Primary action: none added; tapping a product card still opens /product/[id].
Entry / exit: every product grid (home, explore, store, related, suggestions) keeps its current entry and navigation.
States: loading skeletons follow the same column counts; empty, error and sold-out states are unchanged.
Data / failure: no data change and no new failure path.
Not doing: no card redesign, no page gutter change, no change to the 200px desktop card size or pages that set their own md columns.
Files: src/features/shop/ProductGrid.tsx, docs/UIUX.md, WORKLOG.md.

## 93. Brief: recently viewed sits after product reviews

Goal: keep the product page reading order products, then reviews, then recently viewed.
Primary action: none added; the existing recently viewed cards still open their product.
Entry / exit: unchanged; the section only moves below the reviews block.
States: loading, empty and error states of both sections are unchanged.
Data / failure: no data change and no new failure path.
Not doing: no restyle, no change to what recently viewed lists or where reviews/questions sit.
Files: src/app/product/[id]/page.tsx, docs/UIUX.md, WORKLOG.md.

## 94. Brief: clothing-first category order, no Curve, Lingerie alone and Holidays

Goal: list clothing categories first, drop Curve, make Lingerie its own category and add Holidays.
Primary action: pick a category pill, product-form option or dashboard category filter as before.
Entry / exit: existing category pills, dropdowns and store filters render the updated list; navigation is unchanged.
States: each category keeps its normal pill/option and empty-feed states; old Curve products stay readable via their key.
Data / failure: category entries live in `src/lib/categories.ts`; no data migration or new failure path.
Not doing: no layout, skeleton or other screen changes, and no separate Sleep category.
Files: src/lib/categories.ts, docs/UIUX.md, WORKLOG.md.

## 95. Brief: posts featuring a product sit after its reviews

Goal: read the product page in the order details, reviews, then posts featuring the product.
Primary action: none added; review and post cards keep their existing links and actions.
Entry / exit: unchanged; only the two sections swap places on the page.
States: both sections keep their loading, empty and error behaviour; a section with no content still renders nothing.
Data / failure: no data change and no new failure path.
Not doing: no restyle, no change to the review sheet or to where recently viewed and questions sit.
Files: src/app/product/[id]/page.tsx, docs/UIUX.md, WORKLOG.md.

## 96. Brief: standard media viewer for chat documents

Goal: documents sent in chat open in the same full-screen media viewer chrome as photos and videos, with an in-app preview for PDFs, Office documents, text and images.
Primary action: tap a file bubble or a row in Details > Files to open its preview; use the bottom bar to open, save, share or delete it and the 3-dot menu to jump to the message.
Entry / exit: existing file tap paths in chat and shared history; back button, Escape or Delete closes the viewer as before.
States: PDF, Word, Excel and PowerPoint render in an embedded preview; text files load as text with a skeleton; images render inline; unsupported or failed files keep the file card with an explanation.
Data / failure: Office previews load from Microsoft's Office Online embed using the public file URL; a failed text fetch keeps the existing fallback message; no data or write changes.
Not doing: no change to upload, file bubbles, the photo/video viewer, the Files tab listing or delete/forward behaviour.
Files: src/features/chat/media/FileViewer.tsx, src/features/chat/media/preview.ts, src/features/chat/media/preview.test.ts, docs/UIUX.md, WORKLOG.md.

## 97. Brief: document previews work on mobile and iPad

Goal: PDFs and Office documents sent in chat preview in place on phones and iPads instead of a blank or stuck iframe.
Primary action: tap a file bubble or a Files row to open the viewer; the document loads inside the viewer.
Entry / exit: same chat and Details > Files paths; close with back, Escape or Delete as before.
States: PDF and Office files load in the embedded viewer on phones, tablets and iPads; desktop keeps the native PDF and Office Online embeds; text, images and other files are unchanged.
Data / failure: phones and iPads use Google Docs Viewer for the public file URL because iOS cannot scroll PDF iframes or run Office Online embeds; desktop keeps the existing embeds; the Open action still opens the file directly if the preview fails; no data or write changes.
Not doing: no upload, file bubble, photo/video viewer, Files tab or delete changes.

## 98. Brief: Parrel Fit — measurements, outfit studio and fit tray

Goal: let shoppers pick variants and check fit in a product tray, keep a measurement profile, build outfits from saved and auto-saved purchased items, and checkout outfits and items without sold-out products.
Primary action: open Add to cart/Buy now on a product to choose a variant, then add to cart, buy now, add to an outfit or create an outfit; edit measurements in profile edit; build and add/buy outfits from /profile/outfits; checkout selected items or outfits from the cart.
Entry / exit: product page buy buttons open the fit tray (closable, expandable to fullscreen for Fit check); profile edit embeds the measurement profile; own profile links to the outfit studio; cart has Items and Outfits tabs; checkout keeps its existing flow.
States: loading, empty, signed-out, error, saving, success, disabled/out-of-stock and offline-safe storage behaviour in all new UI; sold-out and purchased tags stay visible while selecting checkout lines.
Data / failure: fit_profiles and saved_outfits are owner-only RLS tables; fit_purchased_wardrobe() marks purchased refs; saved and purchased products merge in the studio; cart and checkout enrich lines and exclude unavailable/sold-out items with a visible notice; optional AI fit check is authenticated, rate-limited, timed out and generic on failure.
Not doing: no new payment provider, no 3D engine or garment assets, no change to existing post-outfits tab semantics, no new dependencies.
Files: docs/UIUX.md, WORKLOG.md, supabase/migrations/142_fit_profiles_outfits.sql, src/lib/fit.ts, src/lib/fit.test.ts, src/lib/cart.ts, src/lib/server/fitCheck.ts, src/app/api/fit/check/route.ts, src/features/shop/FitMannequin.tsx, src/features/shop/ProductFitTray.tsx, src/features/profile/MeasurementProfile.tsx, src/features/profile/OutfitStudio.tsx, src/app/profile/outfits/page.tsx, src/app/profile/edit/page.tsx, src/features/profile/ProfileView.tsx, src/app/product/[id]/page.tsx, src/app/cart/page.tsx, src/app/checkout/page.tsx.

## 99. Brief: Parrel Fit revision - friend outfits, measurement page, tray and wardrobe polish

## 100. Brief: Outfit studio redesign to match reference images (2026-12-23)

Goal: build a unified, immersive 3D outfit studio that matches the supplied reference images.
Primary action: save the current combination of items as a new outfit or update an existing one.
Entry / exit: /profile/outfits; "×" button returns to profile.
States: loading skeletons, empty wardrobe/outfits placeholders, saving state on the button.
Data / failure: loads wardrobe items and saved outfits from Supabase; failures show a standard error toast or inline message.
Not doing: no changes to the 3D mannequin engine or physics; no multi-person outfits.
Files: src/features/profile/OutfitStudio.tsx, docs/UIUX.md, WORKLOG.md.

Goal: use the profile banner Outfits pill for the studio and friends' saved outfits, give Measurement profile its own page opened from Edit profile, simplify the fit tray into a shorter variant sheet and a taller Fit check/AI try-on tray with clear light/dark themes, and show the outfit wardrobe as squircle thumbnails.
Primary action: tap Outfits on your banner to open Outfit Studio or on a friend's banner to view their saved outfits; open Measurement profile from Edit profile and adjust measurements with sliders plus minus/plus buttons; open Add to cart/Buy now to pick a variant, or switch to Fit check/AI try-on; tap wardrobe thumbnails to add them to the mannequin.
Entry / exit: product page Add to cart/Buy now open the tray; Edit profile links to /profile/edit/measurements; own profile banner opens /profile/outfits; friend profile banner toggles their outfits section; cart and checkout keep existing flows.
States: loading, empty, signed-out, error, saving, sold-out, already-purchased and excluded-from-checkout states stay visible; sliders show unset values clearly and +/- set/adjust them; tray heights switch cleanly between compact options and tall Fit check/AI try-on with no expand/collapse control.
Data / failure: migration 143 lets signed-in users read a mutual friend's saved_outfits (own rows plus mutual follows, excluding blocks); measurement profile stays owner-only and consent-gated; profile saved outfits read existing refs and product details with empty fallback when unavailable; AI try-on keeps authentication, quota, timeout and generic errors.
Not doing: no new dependencies, no change to checkout money flow, no 3D engine, no change to saved outfit schema; skin tone picker stays on the outfit studio mannequin but is removed from the product tray.
Files: docs/UIUX.md, WORKLOG.md, supabase/migrations/143_saved_outfits_friends.sql, src/lib/fit.ts, src/lib/fit.test.ts, src/features/profile/ProfileView.tsx, src/features/profile/ProfileOutfits.tsx, src/app/profile/edit/page.tsx, src/app/profile/edit/measurements/page.tsx, src/features/profile/MeasurementProfile.tsx, src/features/shop/ProductFitTray.tsx, src/features/profile/OutfitStudio.tsx.


## Brief #101: progressive customer measurement profile

Goal: let a shopper save private body measurements gradually for future garment-fit recommendations.
Primary action: save measurements.
Entry / exit: open Measurements & fit from the owner profile or Edit profile; back returns to the previous profile screen.
States: loading skeleton, empty profile, validation error, saved profile, consent-required disabled save and retry after load failure.
Data / failure: read/write the signed-in user's versioned fit profile through `/api/v1/fit/body-profile`; retain input and show a retryable error on failure.
Not doing: no mannequin, avatar body, fit prediction, size recommendation or public sharing of body measurements.

## Brief #102: seller garment measurement entry

Goal: let a seller record actual garment measurements for every size variant.
Primary action: save the product.
Entry / exit: the panel is part of Add/Edit product; Cancel returns to the product list.
States: no garment type selected, no variants, partial measurements, validation error, saved structured data and legacy size-chart fallback.
Data / failure: write product metadata and per-variant measurements through `/api/v1/fit/products/{productId}`; preserve drafts and show an actionable error if the fit data write fails.
Not doing: no fit scoring, stretch-based size expansion, verification badge or change to the existing size-chart display.

## Brief #103: fit result with calibrated comparison, confidence and alternatives

Goal: let a shopper see whether a size is inside calibrated ranges, what the evidence behind the result is and what an alternative size changes.
Primary action: review the suggested size or closest alternative, then close the sheet.
Entry / exit: opened from Check fit on the product page; Close returns to the product page.
States: loading, sign-in required, missing shopper measurements, seller data missing, no comparable data, calibrated recommendation with or without warnings, no acceptable size, error with retry.
Data / failure: reads the consented profile and product garment data through `/api/v1/fit/assess`; shows the engine explanation and plain-language errors; body values stay private and seller missing points are named.
Not doing: no confidence percentage or accuracy claim, no stretch-based widening, no change to checkout or the legacy fit widgets.

## Brief #104: fit preference and seller silhouette entry

Goal: let shoppers record an "oversized" preference and sellers specify draft style/silhouette alongside garment fit data.
Primary action: save measurements and fit preference (shopper) or save the product (seller).
Entry / exit: Measurements & fit from Edit profile; seller panel inside Add/Edit product.
States: same loading, save, validation and error states as briefs #101 and #102; the four preference options wrap two by two on narrow screens.
Data / failure: `PUT /api/v1/fit/body-profile` and `PUT /api/v1/fit/products/{productId}`; invalid styles are dropped server-side; the oversized preference needs migration 146 and a failed save keeps the chosen value and shows a retryable error.
Not doing: no rename of the legacy stored "slim" value for Fitted, no automatic fit changes from style alone, no new screen.

## Brief #105: body sex and sex-specific body types in the measurement profile

Goal: let a shopper say whether their measurements are for a female or male body so Parrel labels the chest measurement correctly (Bust / Chest) and shows three relevant body-type options instead of one shared list.
Primary action: save measurements, sex and body type.
Entry / exit: Measurements & fit from Edit profile; stays on the same page after saving.
States: no sex chosen yet (body types hidden with a short hint), sex chosen with three options, loading, saving, validation and error states as in brief #101.
Data / failure: stored inside `fit_profiles.details.body_info` via `PUT /api/v1/fit/body-profile` (no migration needed); a body type that does not belong to the chosen sex is rejected server-side; sex is optional and never blocks saving measurements.
Not doing: no inference of sex from name or photo, no sex-based fit thresholds, no automatic size recommendation from body type, no sharing with sellers.

## Brief #106: optional fit step during onboarding

Goal: let a new shopper add their fit sex, fit preference and the three most-used measurements (bust/chest, waist, hip) right after choosing a username, or skip without friction.
Primary action: Save & continue (saves fit profile and finishes onboarding) or Skip for now.
Entry / exit: step 2 of 2 on `/onboarding`; either action goes to the `next` destination.
States: step 1 profile form, step 2 fit form, validation error, consent required, saving, save failure with retry and skip.
Data / failure: `PUT /api/v1/fit/body-profile`; measurements stay empty unless entered; consent must be ticked to save; skipping saves nothing and does not block using Parrel.
Not doing: no full 9-point measurement form in onboarding, no body type requirement, no repeat prompts after skipping.

## Brief #107: periodic fit-measurement nudge in the cart

Goal: occasionally remind a signed-in shopper with an incomplete fit profile to add measurements, only when their cart has women's or men's clothing.
Primary action: Add measurements (opens `/profile/measurements`) or Not now (snoozes for 14 days).
Entry / exit: inline card at the top of the cart's Items tab; disappears when the cart has no eligible clothing, when the profile is complete, or while snoozed.
States: hidden while checking, incomplete profile card, complete profile (hidden), signed-out (hidden), dismissed/snoozed (hidden for 14 days).
Data / failure: reads `/api/v1/fit/body-profile`; a failed or 401 request silently hides the card; snooze is stored per device in localStorage.
Not doing: no blocking modal, no prompt on checkout, no prompt for kids, lingerie, sports or other non-clothing categories, no prompt when the profile is complete.

## Brief #108: graceful uncalibrated fit check and profile sanity warning

Goal: when no calibrated fit rules exist yet, show the measurement comparison honestly without alarming "Could not assess" and repeated "Not calibrated" labels, and flag saved body measurements that look swapped or unit-mixed.
Primary action: review the size-by-size comparison, or Review measurements to open `/profile/measurements`.
Entry / exit: inside the existing Check fit sheet; Review measurements closes the sheet and opens the measurement profile.
States: uncalibrated rules with complete garment data (comparison-only note and neutral "Comparison only" size badges, no per-area status pills), calibrated rules (existing status pills unchanged), missing garment/body data (existing "Could not assess" labels unchanged), implausible profile measurements (non-blocking amber warning).
Data / failure: read-only rendering of `/api/v1/fit/assess`; the warning is computed from the assessed body points (waist vs hip); no new API call or storage write.
Not doing: no fit recommendations or thresholds, no blocking of measurements or assessment, no claim that unusual proportions are wrong, no redesign outside the fit sheet.

## Brief #109 — Responsive desktop shop and navigation
Goal: make product browsing use laptop and wide-screen space efficiently while keeping mobile and touch layouts usable.
Primary action: browse and open a product card.
Entry / exit: applies to the shop home and Explore; navigation remains available from the desktop sidebar or mobile chrome.
States: desktop sidebar visible on load, slides out after 3 seconds, returns on hover and slides out again after 3 seconds; reduced-motion preferences use the global motion override.
Data / failure: presentation-only changes; product and fit data contracts remain unchanged.
Not doing: no new fit recommendations or calibration thresholds; no automatic fit verdict from dummy data.


## Explore category navigation: top-level departments and filters

Goal: make the Explore shop categories easy to scan and evenly spaced across desktop and mobile.
Primary action: select a department or open product filters.
Entry / exit: the navigation appears below the Explore search field; category selection updates the product grid; filters expand inline.
States: selected category, empty category, active filter indicator, expanded/collapsed filters, horizontally scrollable mobile navigation.
Data / failure: existing product category keys are grouped into All, Men, Women, Kids, Accessories and More; no database changes.
Not doing: no gender-specific subcategory taxonomy yet; that will be designed separately before implementation.
Files: src/app/explore/page.tsx, src/components/ui/icons.tsx, docs/UIUX.md.
