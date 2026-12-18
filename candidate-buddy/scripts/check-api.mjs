// Checks the brief's limits against a running dev server. It RESETS the dev user's demo data.
// Run: npm run dev, then in another terminal: npm run test:api
import assert from "node:assert/strict";

const BASE = process.env.CHECK_URL || "http://localhost:3001";
const call = async (path, body, method = "POST", headers = {}) => {
  const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, ...(await r.json()) };
};
const sim = (action) => call("/api/dev/simulate", { action });
const sync = () => call("/api/me/buddy/sync", { active: true });
const announce = (quiet = false) => call("/api/me/buddy/announce", { quiet });
const apply = (jobId) => call("/api/me/applications", { jobId });
const open = () => call("/api/me/buddy/open", {});
const check = async (name, fn) => { await sim("reset"); await fn(); console.log("ok  " + name); };

await check("one automatic bubble per visit, plus the one for the first application", async () => {
  await sim("profile_viewed");
  const a = await announce();
  assert.deepEqual([a.update.type, a.bubble], ["profile_viewed", true]);
  await sim("profile_viewed");
  assert.equal((await announce()).bubble, false, "second automatic bubble must not open");
  await apply("demo-pm-1");
  const b = await announce();
  assert.deepEqual([b.update.type, b.bubble, b.update.jobs.length], ["application_sent", true, 5]);
  assert.match(b.update.text, /^First one's in! You'll hear from us within 15 days/);
  await apply("demo-pm-2");
  assert.equal((await announce()).update, null, "the second application is not announced");
  assert.equal((await sync()).unread, 3, "nor counted on the badge");
});

await check("the first application is the first once: parallel clicks, a dismissal or other news can't repeat or lose it", async () => {
  await call("/api/me/buddy/dismiss"); await sim("profile_viewed");
  const r = await Promise.all(["demo-pm-1", "demo-pm-2", "demo-pm-5"].map(apply));
  assert.equal(r.filter((x) => x.first).length, 1);
  const a = await announce();
  assert.deepEqual([a.update.type, a.bubble], ["application_sent", true]);
  assert.equal((await announce()).update.type, "profile_viewed", "other news still comes, afterwards");
  assert.equal((await apply("demo-pm-4")).first, false);
});

await check("a refresh or second device never replays, and only one of two devices wins", async () => {
  await sim("profile_viewed");
  const both = await Promise.all(Array.from({ length: 6 }, () => announce()));
  assert.equal(both.filter((r) => r.bubble).length, 1);
  assert.equal(both.filter((r) => r.update).length, 1);
  assert.equal((await sync()).fresh, false);
  assert.equal((await announce()).update, null);
});

await check("a new visit allows a bubble again", async () => {
  await sim("profile_viewed"); await announce();
  await sim("new_visit"); await sim("profile_viewed");
  assert.equal((await announce()).bubble, true);
});

await check("several at once: only the highest shows", async () => {
  await sim("new_matches"); await sim("profile_viewed"); await sim("not_selected"); await sim("shortlisted");
  assert.equal((await announce()).update.type, "shortlisted");
  assert.equal((await announce()).update, null);
  assert.equal((await sync()).unread, 4);
});

await check("dismissed: quiet for 24 hours, except Shortlisted", async () => {
  const { dismissedUntil } = await call("/api/me/buddy/dismiss");
  assert.ok(Math.abs(new Date(dismissedUntil) - Date.now() - 86_400_000) < 5000);
  await sim("profile_viewed"); assert.equal((await announce()).bubble, false);
  await apply("demo-pm-1"); assert.equal((await announce()).bubble, true, "the once-only message is an exception too");
  await sim("shortlisted"); assert.equal((await announce()).bubble, true);
});

await check("opening clears the badge on every device", async () => {
  await sim("profile_viewed"); await sim("new_matches");
  assert.equal((await open()).updates.length, 2);
  assert.deepEqual([(await sync()).unread, (await sync()).fresh], [0, false]);
});

await check("a tap shows the most important unread update, one at a time", async () => {
  await sim("new_matches"); await sim("profile_viewed");
  const next = async () => (await call("/api/me/buddy/open", { id: "next" })).updates.map((u) => u.type);
  assert.deepEqual([await next(), (await sync()).unread, await next(), await next()], [["profile_viewed"], 1, ["new_matches"], []]);
});

await check("hidden: no reactions, notifications still counted", async () => {
  await call("/api/me/buddy/prefs", { hidden: true }, "PATCH");
  await sim("profile_viewed");
  assert.equal((await announce()).update, null);
  const s = await sync();
  assert.deepEqual([s.hidden, s.unread], [true, 1]);
});

await check("reduced motion: no bubble, and it doesn't use up the visit's bubble", async () => {
  await sim("profile_viewed"); assert.equal((await announce(true)).bubble, false);
  await sim("profile_viewed"); assert.equal((await announce()).bubble, true);
});

await check("copy: external jobs never promise 15 days; applying twice counts once", async () => {
  await apply("demo-pm-3");
  assert.equal((await apply("demo-pm-3")).alreadyApplied, true);
  const { updates } = await open();
  assert.deepEqual(updates.map((u) => u.text), ["First one's in! We've added it to your tracker."]);
  await sim("not_selected");
  assert.equal((await announce()).update.text, "Not this one. But these 3 fit you better.");
});

await check("bad input is refused", async () => {
  assert.equal((await apply("nope")).status, 404);
  assert.equal((await call("/api/me/buddy/track", { event: "other" })).status, 400);
  assert.ok([401, 404].includes((await call("/api/internal/events", { type: "new_matches", username: "x" }, "POST", { Authorization: "Bearer wrong" })).status));
});

await sim("reset");
console.log("\nall checks passed");
