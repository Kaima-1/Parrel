# View / UI optimization reference

Full rules for safe-area and device handling. Read this before making a UI/view change; the short version lives in the root CLAUDE.md.

## Targets
- desktop (mouse), iPhone (notch/Dynamic Island + home indicator), Android (cutouts, gesture bar), iPad/tablet (touch, keeps mobile behaviours).

## Breakpoint / device behaviour
- Tailwind `md` (768px) swaps the phone chrome for the desktop sidebar. Phone chrome (top bar, bottom nav, notch cover) is `md:hidden`; the sidebar is `hidden md:flex`.
- Touch tablets at 768px+ must still get touch behaviour: use `(pointer: coarse)` / `(hover: none)`, not width alone.

## Safe areas
- Top: `env(safe-area-inset-top)`. Existing helpers: `--topbar-h` (set by Navbar), `.stick-top`, `.pt-safe`, `.ui-header-safe`, `.ui-notchbar`, notch cover div in Navbar.tsx and NavChrome.tsx. Content must never sit under the notch or the top bar.
- Bottom: `env(safe-area-inset-bottom)`. Helpers: `.pb-safe`, `.app-bottom-nav`, `.composer-pad`, `.chat-list-pad`. Every fixed bottom bar (composer and similar) sits above the bottom nav plus the inset. Prefer `max(8px, env(...))` so Android gets padding too. Buy, checkout and place-order bars stick under the top bar for the whole page only on coarse-pointer portrait viewports up to 1024px (briefs 32, 34); all three keep their natural in-flow spots (product below stock count, cart below items, checkout below the order summary), the product bar switches to fixed under `--topbar-h` once it reaches the top bar, and desktop/landscape keep normal flow with desktop product using its original two-button row and cart/checkout using their summary-card actions.
- Sides: landscape needs `env(safe-area-inset-left/right)`; body and `.app-bottom-nav` already have it, fixed bars and the sidebar need it too.
- Keyboard/full-height layers: `.vv-fixed` and `.vv-overlay` follow the visual viewport. Use `100dvh`, not `100vh`.

## Device info & viewport meta
- ViewportSync.tsx sets `data-size` (phone/tablet/desktop), `data-orient`, `data-short` on <html> and `--app-w`, `--app-h`.
- Viewport meta is in src/app/layout.tsx (`viewportFit: cover`, zoom locked). Do not change it.

## Files to look at first
- src/components/layout/Navbar.tsx, NavChrome.tsx, src/app/globals.css (search "safe-area"), src/components/system/ViewportSync.tsx.
- Change page files only for that page's own top or bottom spacing.

## Skeletons
- loading.tsx and the page's own loading state must render the same component from src/components/ui/PageSkeletons.tsx.
- Never draw a second inline animate-pulse skeleton in a page, and never show counts or numbers while loading.
- Product, cart and checkout skeletons keep their action bars in flow with the real responsive classes (`.portrait-action-mobile`, `.portrait-action-inline`, `.portrait-action-bar`, `lg:hidden`), matching portrait touch, desktop and resized views.
