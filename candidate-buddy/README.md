# SyncUp candidate buddy

The mascot for **candidates**. It tells them when something happens and brings them back to their applications and matched jobs. It is not a chatbot: it uses rules over SyncUp data, with no AI.

The bot that **recruiters** talk to on a public profile is a separate project in `../recruiter-bot`.

## Run locally

```bash
cp .env.example .env.local       # first time only
npm install
brew services start mongodb-community   # or any MongoDB URI in .env.local
npm run indexes && npm run seed  # once
npm run dev                      # http://localhost:3001
```

**Taking this over? Read [`components/buddy/README.md`](components/buddy/README.md) first.** It explains how the mascot works and how to plug it in.

The pages copy two SyncUp screens, only to show the mascot in place. They have no test buttons. `/playground` (development only) shows all 9 states and has a button for every event.

In development, every refresh starts the demo again, so you can press Fast Apply as often as you like (`lib/demo-reset.ts`). In production an application stays applied.

To share the demo, build and start it with `DEMO_SITE=1`: `/playground` stays available and every visitor gets their own demo account. Never set it on the real site.

## The flow

1. `/` shows one job in the middle of a black page. The mascot hangs by one hand from the middle of the card's right edge and says "psst...", then "hii".
2. **Fast Apply, for the first time ever:** it glides to the top left of the message and celebrates: "Applied successfully! Here are 5 more recommended jobs for you." Later applications only get a small cheer. See "The invite link" in [`components/buddy/README.md`](components/buddy/README.md).
3. **Show me the jobs** opens `/jobs`, which lists only those 5. It never opens by itself.
4. **Ignore**, or **Ignore these jobs** on that page: it shows what else SyncUp can do. Only on a click.

| Check | Command |
|---|---|
| Rules, copy and placement | `npm test` |
| Bubble limits, devices (needs `npm run dev`; resets the dev user's demo data) | `npm run test:api` |

## Where things are

| File | What it does |
|---|---|
| `components/buddy/` | The mascot itself, with its own README |
| `lib/rules.ts` | All wording, timings, links, priority, job matching |
| `lib/place.ts` | Keeps the bubble off buttons and fields |
| `lib/buddy.ts` | Server: visits, bubble limits, dismissal, read state |
| `lib/jobs.ts` | Server: jobs, applications, turning events into updates |
| `app/page.tsx`, `app/jobs/`, `components/*.tsx`, `demo.css` | Demo pages, not part of the mascot |

## Using this backend

1. Copy `lib/` and `app/api/` (leave out `app/api/dev/` and `lib/demo-data.ts` and `lib/demo-reset.ts`).
2. Replace `getCurrentUser()` in `lib/auth.ts` with your session lookup. Until then nobody is signed in on production.
3. `lib/jobs.ts` reads `BuddyJobs` and `BuddyApplications`. Point these at your real jobs and applications.
4. Set `INTERNAL_API_SECRET` and report events from your backend:

```bash
curl -X POST https://your-app/api/internal/events \
  -H "Authorization: Bearer $INTERNAL_API_SECRET" -H "Content-Type: application/json" \
  -d '{"type":"shortlisted","username":"some-user","jobId":"job-123"}'
```

Types: `profile_viewed` (needs `viewerId`), `shortlisted` and `not_selected` (need `jobId`), `new_matches`. Sending the same event twice creates one update.

## How the brief was read

- **Visit:** ends after 30 minutes without activity, and is shared by all of a user's devices.
- **Applying:** the first application of a person's life opens the message with 5 more jobs; later ones don't. Shortlisted and Not selected open a message too. Closing it is not a dismissal.
- **Size:** 92px, same as the recruiter bot. This replaces the 72px and 56px in the brief.
- **Limit:** Shortlisted and the first application ignore a dismissal. Shortlisted still counts towards the one automatic bubble per visit.
- **Dismissed:** the X on an automatic bubble.
- **Busy, asleep or away:** the badge updates, and the reaction waits until the person is free.
- **Reduced motion:** badge only, so no automatic bubble either.
- **Look:** the homepage mascot is a smooth drawing in a pixel-art world, so its exact shape is kept. The magnifying glass, confetti, sparkles, cheeks, "z z" and bubble font are pixel art.
- **Technology:** SVG and CSS instead of Rive.

Tracking events are saved in `BuddyEvents`. Forward them to your analytics tool in `app/api/me/buddy/track/route.ts`.
