<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Architecture

Read `WORKLOG.md` before modifying code. Its architecture and UI/UX contracts are mandatory: server-only code in `src/lib/server`, centralized auth, safe outbound HTTP, idempotent money RPCs, generic error responses, tests plus typecheck/build before commit.

Before adding a UI feature or screen, read `docs/UIUX.md` and write its six-line design brief. Follow `docs/VIEWOPT.md` for device, safe-area and skeleton behavior.
