import "server-only";
import { cols, type JobDoc, type UserDoc } from "./db";
import { HttpError } from "./http";
import { getState, type UpdateView } from "./buddy";
import { MORE_JOBS, rankJobs, type UpdatePayload, type UpdateType } from "./rules";

const jobView = (j: JobDoc & { shared?: string[] }, applied: Set<string>) => ({
  jobId: j.jobId, title: j.title, company: j.company, location: j.remote ? `${j.location} · Remote` : j.location,
  external: j.source === "external", url: j.url ?? null, shared: j.shared ?? [], skills: j.skills, applied: applied.has(j.jobId),
  type: j.type, exp: j.exp, salary: j.salary, level: j.level, about: j.about, duties: j.duties, postedAt: j.postedAt.toISOString(), city: j.location, remote: j.remote,
});
export type JobView = ReturnType<typeof jobView>;

async function appliedIds(user: UserDoc) {
  const { applications } = await cols();
  return new Set((await applications.find({ userId: user._id }, { projection: { jobId: 1 } }).toArray()).map((a) => a.jobId));
}
const openJobs = async () => (await cols()).jobs.find().sort({ postedAt: -1 }).limit(500).toArray();

export async function matchedJobs(user: UserDoc): Promise<JobView[]> {
  const [jobs, applied] = await Promise.all([openJobs(), appliedIds(user)]);
  return rankJobs(user, jobs).map((j) => jobView(j, applied));
}

/** Any one open job, for the job page. Without an id: the newest. */
export async function oneJob(user: UserDoc, jobId?: string): Promise<JobView | null> {
  const [jobs, applied, ranked] = await Promise.all([openJobs(), appliedIds(user), matchedJobs(user)]);
  const j = jobs.find((x) => x.jobId === jobId) ?? jobs[0];
  return j ? jobView({ ...j, shared: ranked.find((r) => r.jobId === j.jobId)?.shared }, applied) : null;
}

/**
 * The "5 more jobs" page. `pick` is the exact list the mascot promised, so the page still shows
 * the same 5 after a refresh or after applying to one of them. Without it: the 5 best open matches.
 */
export async function recommendedJobs(user: UserDoc, pick: string[] = []): Promise<JobView[]> {
  const all = await matchedJobs(user);
  const picked = pick.flatMap((id) => all.find((j) => j.jobId === id) ?? []);
  return (picked.length ? picked : all.filter((j) => !j.applied)).slice(0, MORE_JOBS);
}

/** Adds the jobs to show with an update: 5 more after applying, the better fits after a no. */
export async function withJobs(user: UserDoc, u: UpdateView) {
  let jobs: JobView[] = [];
  if (u.type === "application_sent") jobs = (await matchedJobs(user)).filter((j) => !j.applied).slice(0, MORE_JOBS);
  if (u.type === "not_selected") jobs = (await matchedJobs(user)).filter((j) => u.jobIds.includes(j.jobId));
  return { ...u, jobs };
}
export type UpdateWithJobs = Awaited<ReturnType<typeof withJobs>>;

/* ---------- events → updates ---------- */

async function addUpdate(user: UserDoc, type: UpdateType, dedupeKey: string, payload: UpdatePayload, read: Date | null = null) {
  const { updates } = await cols();
  try {
    await updates.insertOne({ userId: user._id, type, payload, dedupeKey, createdAt: new Date(), readAt: read, announcedAt: read });
    return { created: true };
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return { created: false }; // already recorded
    throw e;
  }
}

/**
 * ONCE PER PERSON: true only for the very first application someone ever sends, which is what a person does who
 * signed up from a job link we sent them. People who had applied before the mascot existed never get it.
 * The flag is a conditional write, so two applications at the same moment can't both be the first.
 */
async function claimFirstApply(user: UserDoc) {
  const { applications, states } = await cols();
  // anything older than a minute is a real earlier application, not a click from this same moment
  if (await applications.findOne({ userId: user._id, createdAt: { $lt: new Date(Date.now() - 60_000) } })) return false;
  await getState(user._id);
  return (await states.updateOne({ _id: user._id, firstApplyDone: { $ne: true } }, { $set: { firstApplyDone: true } })).modifiedCount === 1;
}

export async function apply(user: UserDoc, jobId: string) {
  const { jobs, applications } = await cols();
  const job = await jobs.findOne({ jobId });
  if (!job) throw new HttpError(404, "That job is no longer open");
  const now = new Date();
  const r = await applications.updateOne(
    { userId: user._id, jobId },
    { $setOnInsert: { userId: user._id, jobId, title: job.title, company: job.company, source: job.source, status: "applied", createdAt: now, updatedAt: now } },
    { upsert: true },
  );
  const first = r.upsertedCount ? await claimFirstApply(user) : false;
  if (r.upsertedCount) {
    // only the first one is announced; the rest go into the notification list as already read
    await addUpdate(user, "application_sent", `applied:${jobId}`, { jobId, jobTitle: job.title, company: job.company, external: job.source === "external", first }, first ? null : now);
  }
  return { ok: true, alreadyApplied: !r.upsertedCount, first };
}

export async function profileViewed(user: UserDoc, viewerId: string) {
  return addUpdate(user, "profile_viewed", `view:${viewerId}:${new Date().toISOString().slice(0, 10)}`, {});
}

export async function decide(user: UserDoc, jobId: string, status: "shortlisted" | "not_selected") {
  const { applications } = await cols();
  const a = await applications.findOneAndUpdate({ userId: user._id, jobId }, { $set: { status, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!a) throw new HttpError(404, "Application not found");
  const jobIds = status === "not_selected" ? (await matchedJobs(user)).filter((j) => !j.applied).slice(0, 3).map((j) => j.jobId) : undefined;
  return addUpdate(user, status, `${status}:${jobId}`, { jobId, jobTitle: a.title, company: a.company, jobIds });
}

/** Re-runs matching and reports only jobs this candidate hasn't been told about. */
export async function refreshMatches(user: UserDoc) {
  const { states } = await cols();
  const known = new Set((await getState(user._id)).knownMatches);
  const jobIds = (await matchedJobs(user)).filter((j) => !j.applied && !known.has(j.jobId)).map((j) => j.jobId);
  if (!jobIds.length) return { created: false, count: 0 };
  await states.updateOne({ _id: user._id }, { $addToSet: { knownMatches: { $each: jobIds } } });
  const r = await addUpdate(user, "new_matches", `match:${[...jobIds].sort().join(",")}`, { count: jobIds.length, jobIds: jobIds.slice(0, 20) });
  return { ...r, count: jobIds.length };
}
