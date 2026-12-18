import "server-only";
import { ObjectId } from "mongodb";
import { cols, type BuddyStateDoc, type UpdateDoc, type UserDoc } from "./db";
import { DISMISS_MS, VISIT_GAP_MS, copyFor, ctaFor, ignoresDismissal, pickTop, usesVisitBubble, type UpdateType } from "./rules";

/** What the browser gets for one update. */
export const view = (u: UpdateDoc) => ({
  id: String(u._id), type: u.type, text: copyFor(u.type, u.payload), cta: ctaFor(u.type, u.payload),
  detail: [u.payload.jobTitle, u.payload.company].filter(Boolean).join(" · ") || null,
  at: u.createdAt.toISOString(), unread: !u.readAt, external: !!u.payload.external, jobId: u.payload.jobId ?? null, jobIds: u.payload.jobIds ?? [],
});
export type UpdateView = ReturnType<typeof view>;

export async function getState(userId: ObjectId): Promise<BuddyStateDoc> {
  const { states } = await cols();
  const fresh: Omit<BuddyStateDoc, "_id"> = { hidden: false, cheeks: true, dismissedUntil: null, visit: null, knownMatches: [] };
  const upsert = () => states.findOneAndUpdate({ _id: userId }, { $setOnInsert: fresh }, { upsert: true, returnDocument: "after" });
  // two tabs opening at once can race on the insert; the second try finds the document
  const s = await upsert().catch((e) => { if (e?.code === 11000) return upsert(); throw e; });
  return s!;
}

/** A visit spans all devices and ends after 30 minutes without activity. Idle tabs never start or extend one. */
async function touchVisit(userId: ObjectId) {
  const { states } = await cols();
  await getState(userId);
  const now = new Date();
  const started = await states.updateOne(
    { _id: userId, $or: [{ visit: null }, { "visit.lastSeenAt": { $lt: new Date(+now - VISIT_GAP_MS) } }] },
    { $set: { visit: { startedAt: now, lastSeenAt: now, autoUsed: false } } },
  );
  if (!started.modifiedCount) await states.updateOne({ _id: userId }, { $set: { "visit.lastSeenAt": now } });
}

export async function sync(user: UserDoc, active: boolean) {
  if (active) await touchVisit(user._id);
  const { updates } = await cols();
  const [s, unread, fresh] = await Promise.all([
    getState(user._id),
    updates.countDocuments({ userId: user._id, readAt: null }),
    updates.countDocuments({ userId: user._id, readAt: null, announcedAt: null }, { limit: 1 }),
  ]);
  return { unread, fresh: fresh > 0, hidden: s.hidden, cheeks: s.cheeks, dismissedUntil: s.dismissedUntil?.toISOString() ?? null };
}

/**
 * The browser calls this when it is free to react (awake, visible, nobody typing).
 * Claims the batch of new updates, returns only the highest, and says whether it may open a bubble.
 * Every claim is a conditional write, so two devices can never both win.
 */
export async function announce(user: UserDoc, quiet: boolean) {
  const { updates, states } = await cols();
  await touchVisit(user._id);
  if ((await getState(user._id)).hidden) return { update: null, bubble: false };

  const all = await updates.find({ userId: user._id, readAt: null, announcedAt: null }).toArray();
  // "Applied successfully!" shows once in a lifetime and answers a click, so it goes first and other news waits its turn
  const mine = all.filter((u) => u.type === "application_sent");
  const fresh = mine.length ? mine : all;
  const top = pickTop(fresh);
  if (!top) return { update: null, bubble: false };
  const now = new Date();
  const won = await updates.updateOne({ _id: top._id, announcedAt: null }, { $set: { announcedAt: now } });
  await updates.updateMany({ _id: { $in: fresh.map((f) => f._id!) }, announcedAt: null }, { $set: { announcedAt: now } });
  if (!won.modifiedCount) return { update: null, bubble: false };

  let bubble = false;
  const limited = usesVisitBubble(top.type);
  // quiet = reduced motion: badge only, except for the answer to the candidate's own Apply click
  if (!quiet || !limited) {
    const r = await states.updateOne(
      {
        _id: user._id, hidden: false, ...(limited ? { "visit.autoUsed": false } : {}),
        ...(ignoresDismissal(top.type) ? {} : { $or: [{ dismissedUntil: null }, { dismissedUntil: { $lte: now } }] }),
      },
      { $set: limited ? { "visit.autoUsed": true } : { "visit.lastSeenAt": now } },
    );
    bubble = r.matchedCount === 1;
  }
  return { update: view(top), bubble };
}

/**
 * Marks updates as read on every device and returns them.
 * which: an id = that one, "next" = the most important unread one (a tap on the mascot), nothing = all of them.
 */
export async function openBubble(user: UserDoc, which?: string) {
  const { updates } = await cols();
  const now = new Date();
  const id = which === "next" ? pickTop(await updates.find({ userId: user._id, readAt: null }).toArray())?._id?.toString() : which;
  if (which === "next" && !id) return { updates: [] };
  const list = await updates.find({ userId: user._id, readAt: null, ...(id ? { _id: new ObjectId(id) } : {}) }).sort({ createdAt: -1 }).toArray();
  await updates.updateMany({ _id: { $in: list.map((u) => u._id!) } }, { $set: { readAt: now } });
  await updates.updateMany({ _id: { $in: list.map((u) => u._id!) }, announcedAt: null }, { $set: { announcedAt: now } });
  return { updates: list.slice(0, 20).map(view) };
}

export async function dismiss(user: UserDoc) {
  const { states } = await cols();
  await getState(user._id);
  const until = new Date(Date.now() + DISMISS_MS);
  await states.updateOne({ _id: user._id }, { $set: { dismissedUntil: until } });
  return { dismissedUntil: until.toISOString() };
}

export async function setPrefs(user: UserDoc, p: { hidden?: boolean; cheeks?: boolean }) {
  const { states } = await cols();
  await getState(user._id);
  const set = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
  if (Object.keys(set).length) await states.updateOne({ _id: user._id }, { $set: set });
  const s = await getState(user._id);
  return { hidden: s.hidden, cheeks: s.cheeks };
}

export async function listUpdates(user: UserDoc, limit = 50, type?: UpdateType) {
  const { updates } = await cols();
  return (await updates.find({ userId: user._id, ...(type ? { type } : {}) }).sort({ createdAt: -1 }).limit(limit).toArray()).map(view);
}
