# Parrel Development Guidelines

**Stack**: Next.js 16.4.6, React 19.3.0, Supabase (@supabase/supabase-js ^2.119.2, @supabase/ssr ^0.12.7), Tailwind CSS ^4, Vitest. Deployed to Cloudflare Workers with OpenNext.

**Commands** (package.json scripts):
- dev: `next dev`
- build: `next build`
- lint: `eslint`
- test: `vitest run`
- type check: `npx tsc --noEmit`
- Do NOT run `npm run deploy` or `npm run preview`. Cloudflare builds from the main branch on push.

**Next.js 16 note**: it has breaking changes. Before using an unfamiliar Next API, read only the one matching guide in node_modules/next/dist/docs/. Middleware is now src/proxy.ts.

**Folder map (src/)**:
- app: App Router pages and route handlers, one folder per route
- components: shared UI (layout, media, providers, system, ui)
- features: feature code (chat, dashboard, explore, feed, media, notifications, profile, shop, stories)
- hooks: custom React hooks
- lib: app logic and helpers (cart, orders, payment, posts, social, cache and more); lib/server is server-only code; lib/supabase is client setup; *.test.ts files sit beside the code
- types: TypeScript types (database.ts)
- utils: helper functions
- proxy.ts: request proxy at src root

**Skeletons**: shared pieces are src/components/ui/Skeleton.tsx, RouteSkeleton.tsx and PageSkeletons.tsx. Each route has a loading.tsx under src/app (about 21, find them with a file search). A skeleton must match the layout of its real page. When asked to fix skeletons, change skeletons only, never the real pages.

**Migrations**: supabase/migrations/, named NNN_name.sql. Before adding one, look at the newest files in the folder and follow their numbering and naming.

**Other folders**: docs/ has DATABASE.md, ENVIRONMENT.md and CHANGELOG.md; open them only when relevant. scripts/ holds one-off maintenance scripts. Root apply-*.mjs files are one-off patch scripts: do not read or run them.

**Hosting**: Cloudflare Worker built from GitHub main. Pushing to main deploys.

**Rules**: Never print secret values. Do not edit .env files. Do not read node_modules, .next or .open-next, except the single Next guide above.
