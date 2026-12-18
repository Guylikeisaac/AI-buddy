# For the AI working on this project

This is SyncUp's mascot for candidates: a small character that hangs on a job card and reacts to what happens to their applications. The front end is finished. The usual job now is to connect it to SyncUp's real site and backend.

Read `components/buddy/README.md` before changing anything. It has the flow, the states, the once-only rule and a table of what to edit.

## What is real and what is demo

| Path | Keep? |
|---|---|
| `components/buddy/`, `lib/rules.ts`, `lib/place.ts` | Yes: the mascot itself |
| `app/fonts/` | Yes: its fonts |
| `lib/{buddy,jobs,db,auth,http}.ts`, `app/api/me/`, `app/api/internal/` | Working reference backend (MongoDB). Use it or rebuild it behind `components/buddy/server.ts` |
| `app/page.tsx`, `app/jobs/`, `app/playground/`, `components/*.tsx`, `components/demo.css` | Demo copies of SyncUp screens. Replace with the real ones |
| `lib/demo.ts`, `proxy.ts`, `lib/demo-data.ts`, `lib/demo-reset.ts`, `app/api/dev/`, `scripts/seed.mjs` | Demo only. Never ship |

## Connecting it, in order

1. Put `<BuddyLoader />` in the real root layout and load the Caveat font.
2. Put `<MascotAnchor />` in the real job card and `data-mascot-grip` on the row its hand should hold.
3. Make the real Apply button call `applyTo(job)`.
4. Rewrite the function bodies in `components/buddy/server.ts` for the real API. Keep the names and return types.
5. `apply` must return `first: true` only for the first application of that person's life, decided on the server with one atomic write.
6. After sign-up from an invite link, send the person back to the same job link.
7. Set the real URLs in `jobHref` and `jobsHref` in `lib/rules.ts`.
8. Connect every emotion to its real event: see "Every emotion and what sets it off" in `components/buddy/README.md`. Being rejected, shortlisted, viewed or matched must come from the backend.

## Don't break

- The "Applied successfully!" message shows once per person, ever. Never track that in the browser.
- The test buttons (`components/DemoBar.tsx`) belong on `/playground` only. Never put them on a page candidates see.
- No chat, and nothing opens by itself: jobs and the "what else" message open only on a click.
- Wording lives in `lib/rules.ts`, server calls in `server.ts`. Don't scatter them.
- Reduced motion, keyboard use and 360px wide screens must keep working.

## Check your work

`npx tsc --noEmit`, `npm test`, and with `npm run dev` running, `npm run test:api` (it resets the dev user's demo data).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
