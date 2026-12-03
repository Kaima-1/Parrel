# Parrel project map

Read this first. It says where things live, so you do not have to open many files to find them.

## Stack
- Next.js (App Router) and React, Tailwind CSS, TypeScript
- Supabase: Postgres, sign in, row level security, realtime
- Cloudflare R2 for pictures, videos and files (uploads go straight from the phone to R2)
- Paystack for payments, Resend for email (both need a verified domain), web push for alerts

## Folders
- `src/app`: every screen. A folder is a URL. `api/` holds server routes.
  - `settings`, `dashboard` (store owners), `admin`, `insights` (creator insights, for everyone)
  - `feed`, `explore`, `chat`, `post`, `product`, `store`, `user`, `profile`, `orders`, `cart`, `checkout`
- `src/features`: bigger pieces used by several screens (chat bubbles, media viewer, product form, post card)
- `src/components`
  - `ui`: shared building blocks. `Surface.tsx` is the design system (Group, Row, Panel, Tile, Spark, Bars, SettingsShell)
  - `layout/Navbar.tsx`: side bar, bottom bar, top bar
  - `media/MediaViewer.tsx`: the full screen post viewer
  - `system`, `providers`: things mounted once for the whole app (viewport sync, scroll lock, theme)
- `src/lib`: plain helpers. `server/` is server only (files, email, push, safe picture download)
- `supabase/migrations`: numbered SQL scripts. Run them in order in the Supabase SQL editor. Every script is safe to run twice.
- `docs`: guides (this file, launch, data protection, interview)

## Design system (src/app/globals.css, bottom)
- `ui-page`: page background with soft glow
- `ui-header`: sticky glass title bar. Use `SettingsShell` or `PageHeader` so it sits under the status bar
- `ui-list` and `Row`: plain list rows (Settings style). Panel on tablets and desktops
- `ui-panel`, `ui-tilecard`, `ui-bar`, `Spark`, `Bars`: numbers and charts
- `ui-card`, `ui-card-sm`: rounded glass boxes for forms and content
- `ui-btn`, `ui-btn-ghost`, `ui-chip`, `ui-seg`, `ui-field`: buttons, chips, tab bars, inputs
- `ViewportSync` sets `data-orient` (portrait or landscape), `data-size` (phone, tablet, desktop) and `data-short` on the html tag. Use them for rotation rules.

## Rules that save time
- Every page that shows the bottom bar must keep content clear of it: `pb-28 md:pb-8`
- Never reset the scroll position of a page from a global listener (this broke scrolling once)
- Confirmation popups show text only. Option menus show an icon on every row (`src/lib/popupIcons.ts`)
- A new SQL script gets the next number. Say in the patch notes which scripts to run.

## Switches (environment variables)
- `NEXT_PUBLIC_GOOGLE_AUTH=1`: show Google sign in (needs a verified domain)
- `NEXT_PUBLIC_AI=1` and `ANTHROPIC_API_KEY`: AI description helper for sellers (script 128 first)
- R2 keys: picture and file storage. Resend keys: email.
