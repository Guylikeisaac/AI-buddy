# The mascot: how it works and how to plug it in

Written for the developer taking this over, and for their AI assistant. Everything the mascot needs in the browser is in this folder, plus `lib/rules.ts` (wording, timings, links) and `lib/place.ts` (bubble placement).

## Plug it in

```tsx
// 1. Root layout, once
import BuddyLoader from "@/components/buddy/BuddyLoader";
<BuddyLoader />

// 2. Any card it should hang on (needs position: relative, and no overflow: hidden)
import { MascotAnchor } from "@/components/buddy/anchor";
<div style={{ position: "relative" }}>...<MascotAnchor /></div>

// 3. Your Apply button
import { applyTo } from "@/components/buddy/client";
<button onClick={() => applyTo(job)}>Fast Apply</button>
```

4. Load the `Caveat` font, weight 700, as `--font-caveat` (file in `app/fonts`, loaded in `app/layout.tsx`). Don't use a Google Fonts `<link>`: when Google is slow, it holds up the whole page.
5. Connect the server: change the function bodies in `server.ts` and keep their return types. It is the only file here that calls `fetch`.
6. Change `jobHref` and `jobsHref` in `lib/rules.ts` to your real URLs. The 5-jobs page must show the ids in `?pick=`.
7. On the 5-jobs page, call `mascot.promo()` when the candidate turns the jobs down. `components/SkipJobs.tsx` does this.

It hangs by one hand from the right edge of that card, next to the row marked `data-mascot-grip` (or at the top corner without one), and stays in the middle of the screen as the page scrolls. Without a `MascotAnchor` on the page, it stands in the bottom-right corner. On phones, set `--buddy-nav` to the height of a bottom menu so it stays above it.

There is no chat. A tap shows the most important unread update, or just a wave and "hii". For a "Hide mascot" switch in Settings, call `mascot.setHidden(true)`.

## Files

| File | Job |
|---|---|
| `Mascot.tsx` | The drawing and its 9 poses. Knows nothing about the app. |
| `Buddy.tsx` | The brain: what it does, when, and where it is |
| `Scene.tsx` | Big message in the middle of the screen |
| `anchor.tsx` | Which card it hangs on |
| `client.ts` | What the rest of the site can call |
| `server.ts` | Every server call |
| `BuddyLoader.tsx` | Loads all this after the page is ready |
| `buddy.css` | Looks and animations. Every class starts with `bd-`. |

## The invite link and the once-only message

Why this exists: SyncUp invites people by sending them a job link. They sign up, apply to that job, and that first application is the moment the mascot introduces them to the rest of SyncUp. So the big "Applied successfully! Here are 5 more recommended jobs for you." message shows **once in a person's life**.

| Step | What happens | Where |
|---|---|---|
| 1 | We send a link to one job: `/?job=<jobId>` | `jobHref()` in `lib/rules.ts` |
| 2 | They sign up. **Your sign-up must send them back to that same link.** | your auth, not in this repo |
| 3 | The job page opens with the mascot hanging on the card | `app/page.tsx` |
| 4 | They press Fast Apply | `applyTo(job)` in `client.ts` |
| 5 | The server decides if this is their first application ever | `claimFirstApply()` in `lib/jobs.ts` |
| 6a | First: the mascot goes to the message and shows it | below |
| 6b | Any later one: a small cheer where it hangs. No message, no badge. The notification list still records it, as read. | `applyTo()` |

How "once" is guaranteed. Keep these if you move to your own backend:

- The server decides, never the browser: no localStorage, no cookie. A new phone or a cleared browser must not show it again.
- The flag is `firstApplyDone` on the person's mascot state, set with one conditional write. Two clicks or two tabs at the same moment give exactly one message.
- People who applied before the mascot existed never get it.
- It isn't lost: if they close the tab before seeing it, it shows on their next visit. A 24-hour dismissal doesn't block it, and other news waits behind it.
- To limit it to invited people only, add your check to `claimFirstApply()`, for example `if (!user.invitedBy) return false;`.
- To move the flag to your users table: `UPDATE users SET first_apply_done = true WHERE id = ? AND first_apply_done = false`. One row changed means "first".

In development every refresh forgets everything, so the message shows again each time (`lib/demo-reset.ts`). To see the real behaviour, apply to a second job without refreshing.

## Apply, step by step

```
applyTo(job)                         client.ts
  -> server.apply(jobId)             saves it, answers { first: true | false }
  first: false -> mascot.play("applied")   a small cheer in place, finished
  first: true  -> mascot.refresh()   Buddy.tsx: sync() sees fresh: true
  -> react() -> server.announce()    returns the "application_sent" update with 5 jobs
  -> goMiddle()                      opens Scene; the mascot travels to it, then plays "applied"
       "Show me the jobs"            showJobs() -> /jobs?pick=<the 5 ids> -> hangs on that page's card
       "Ignore"                      skipJobs() -> the "what else SyncUp can do" message
       X, Esc, click outside         closeScene() -> goes back to its card
```

## How it moves

One smooth glide, straight there and straight back, `GLIDE_MS` long. No jumps or hops on the way: keep it calm. `Buddy.tsx` ("Going there and back") plays it with `element.animate()`.

`target()` in `Buddy.tsx` says where it belongs: standing on the top left of a message, or, for the promo on desktop, hanging on the middle of its right edge. If it is sent somewhere else halfway, it turns around from where it is. With reduced motion it is simply there.

On a card it always hangs in the middle: next to the `data-mascot-grip` row, and level with the middle of the screen while the page scrolls.

## States

| `state` | When | Plays |
|---|---|---|
| `idle` | Nothing new | Breathes, blinks |
| `notified` | Unread updates | Still, red badge |
| `notify` | A recruiter viewed them, new matches | Two jumps. Once more after 30s, then stops. |
| `hover` | Mouse over, hello | Waves |
| `applied` | Application sent | Arms up, happy eyes, small confetti |
| `shortlisted` | Shortlisted | Big confetti |
| `not_selected` | Not selected | Calm, small wave |
| `finding` | Looking for jobs or answers | Magnifying glass |
| `sleeping` | 60s without activity | z z |
| `dismissed` | Closed by the candidate | Small, quiet for 24h |

### Every emotion and what sets it off

The candidate never sees a button for these. They happen by themselves when the real thing happens. To watch them, use the buttons on `/playground` (development only).

| Button on `/playground` | What sets it off on the real site | Who does it |
|---|---|---|
| Wave | Opening the page, mouse over, or a tap | Automatic |
| Sleep | 60 seconds without activity | Automatic |
| Reject me | Your backend sends `{"type":"not_selected","username","jobId"}` | `POST /api/internal/events` |
| Shortlist me | Your backend sends `{"type":"shortlisted","username","jobId"}` | `POST /api/internal/events` |
| Recruiter viewed me | Your backend sends `{"type":"profile_viewed","username","viewerId"}` | `POST /api/internal/events` |
| New job matches | Your backend sends `{"type":"new_matches","username"}` when new jobs are posted | `POST /api/internal/events` |
| Ignore the jobs | The candidate presses Ignore on the 5 jobs | `skipJobs()`, or `mascot.promo()` on your page |
| (Fast Apply on the job) | The candidate applies | `applyTo(job)` |

Already have your own notifications? Save them however you like, return them from `sync` and `announce` in `server.ts`, and the mascot plays the matching emotion.

Show one anywhere: `<Mascot state="applied" cheeks runId={0} />`. Change `runId` to replay it.

## Common changes

| To change | Edit |
|---|---|
| Any wording | `lib/rules.ts`: `copyFor`, `sceneCopy`, `HINTS`, `PROMO` |
| Colours of the big message | `.bd-bubble.scene` in `buddy.css` |
| Speed of the glide | `GLIDE_MS` in `Buddy.tsx` |
| Where it stands on a message | `target()` in `Buddy.tsx` |
| Who gets the first-apply message | `claimFirstApply()` in `lib/jobs.ts` |
| Number of jobs | `lib/rules.ts`: `MORE_JOBS` |
| Size | `--size` in `buddy.css`, and the hand position in `.bd-swing` and `.bd-rail` |
| Tilt while hanging | `--tilt` on `.bd-hang` in `buddy.css` (phones have their own) |
| Swing | `@keyframes bd-swing`, and the time in `.bd-hang .bd-swing` |
| The arm it hangs from | `bd-grip` in `Mascot.tsx`. If the hand moves, update `70px 9px` and `.bd-rail` in `buddy.css`, and `HAND_X` in `Buddy.tsx`. |

## Rules to keep

- One message at a time: scene, then bubble, then hint.
- Never interrupt typing, and never cover a button or field with a bubble. Add `data-mascot-avoid` to protect anything else.
- The server decides whether a bubble may show. Don't move that check to the browser, or two devices will show the same one.
- "Applied successfully!" shows once per person, and the server decides that.
- Animate only `transform` (and `translate`, `scale`, `rotate`) and `opacity`.
- Everything must work with reduced motion (no movement) and with the keyboard (Esc closes, focus stays inside the big bubble).
- The speech bubble, wave, magnifying glass and z z stay on the mascot's left, because it hangs on the right edge.
