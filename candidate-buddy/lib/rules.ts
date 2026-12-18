/**
 * The brief's rules as pure functions: no DB, no DOM. Shared by server and client, covered by test/rules.test.ts.
 */

export const UPDATE_TYPES = ["shortlisted", "not_selected", "profile_viewed", "application_sent", "new_matches"] as const;
/** Listed highest priority first. */
export type UpdateType = (typeof UPDATE_TYPES)[number];

export const VISIT_GAP_MS = 30 * 60_000; // 30 min without activity on any device ends a visit
export const DISMISS_MS = 24 * 60 * 60_000;
export const SLEEP_AFTER_MS = 60_000;
export const NUDGE_AFTER_MS = 30_000;

export function pickTop<T extends { type: UpdateType; createdAt: Date | string }>(list: T[]): T | null {
  return [...list].sort((a, b) =>
    UPDATE_TYPES.indexOf(a.type) - UPDATE_TYPES.indexOf(b.type) || +new Date(b.createdAt) - +new Date(a.createdAt))[0] ?? null;
}

/** One automatic bubble per visit. "Applied successfully!" is extra: it answers the candidate's own click and shows once, ever. */
export const usesVisitBubble = (t: UpdateType) => t !== "application_sent";

/** These bring the mascot to the middle of the screen; the rest use the small bubble beside it. */
export const inMiddle = (t: UpdateType) => t === "application_sent" || t === "shortlisted" || t === "not_selected";
export const MORE_JOBS = 5;

/** A dismissal silences everything except Shortlisted and the once-only "Applied successfully!". */
export const ignoresDismissal = (t: UpdateType) => t === "shortlisted" || t === "application_sent";

/* ---------- copy ---------- */

export interface UpdatePayload {
  jobId?: string; jobTitle?: string; company?: string;
  external?: boolean; first?: boolean;
  count?: number; jobIds?: string[];
}

export function copyFor(type: UpdateType, p: UpdatePayload): string {
  switch (type) {
    case "shortlisted": return "YOU'RE SHORTLISTED! Go go go!";
    case "profile_viewed": return "Psst... a recruiter just checked you out.";
    case "application_sent": {
      const lead = p.first ? "First one's in!" : "That's another one in!";
      return p.external ? `${lead} We've added it to your tracker.` : `${lead} You'll hear from us within 15 days, even if it's a no.`;
    }
    case "new_matches": return p.count === 1 ? "Found 1 job that looks like you." : `Found ${p.count ?? 0} jobs that look like you.`;
    case "not_selected": {
      const n = p.jobIds?.length ?? 0;
      if (n === 0) return "Not this one. I'll keep looking with you.";
      return n === 1 ? "Not this one. But this one fits you better." : `Not this one. But these ${n} fit you better.`;
    }
  }
}

/** Link to the "5 more jobs" page, showing exactly these jobs. */
export const jobsHref = (ids: string[]) => (ids.length ? `/jobs?pick=${ids.map(encodeURIComponent).join(",")}` : "/jobs");
/** Link to one job. */
export const jobHref = (id: string) => `/?job=${encodeURIComponent(id)}`;

/** The button on a notification. null = nothing to open. Change the links here to match SyncUp's real pages. */
export function ctaFor(type: UpdateType, p: UpdatePayload): { label: string; href: string } | null {
  switch (type) {
    case "shortlisted": return p.jobId ? { label: "See details", href: jobHref(p.jobId) } : null;
    case "profile_viewed": return null;
    case "application_sent": return { label: "More jobs", href: jobsHref([]) };
    case "new_matches":
    case "not_selected": return { label: p.jobIds?.length === 1 ? "See job" : "See jobs", href: jobsHref(p.jobIds ?? []) };
  }
}

export const srLabel = (unread: number) =>
  unread ? `SyncUp assistant, ${unread} new update${unread === 1 ? "" : "s"}` : "SyncUp assistant";

/** The message in the middle of the screen: hello (handwritten), line (under the job), title (above the buttons). */
export function sceneCopy(type: UpdateType, text: string, external: boolean, jobs: number): { hello: string; line: string | null; title: string | null } {
  if (type === "application_sent") return {
    hello: "Applied successfully!",
    line: external ? "We've added it to your tracker." : "You'll hear from us within 15 days, even if it's a no.",
    title: jobs === 0 ? "That was the last match for now." : jobs === 1 ? "Here's 1 more recommended job for you." : `Here are ${jobs} more recommended jobs for you.`,
  };
  // "Not this one. But these 3 fit you better." -> the first sentence is the hello, the rest is the title
  const [, hello, rest] = text.match(/^(.+?[.!]) (.+)$/) ?? [null, text, null];
  return { hello, line: null, title: rest };
}

/** The tiny things it says while hanging, one after the other, then it stays quiet. It waves with the last one. */
export const HINTS = ["psst...", "hii 👋"] as const;

/** Shown when the candidate clicks Ignore on the 5 jobs: what else SyncUp can do. */
export const PROMO = {
  hello: "Hey there!",
  title: "Your job search just got a major upgrade with SyncUp",
  intro: "Here's what's new:",
  points: [
    ["Track everything", "All your job applications in one place, even from other platforms."],
    ["Apply anywhere", "Apply to jobs listed on company websites and other platforms directly through SyncUp."],
    ["Know why you were rejected", "Get rejection feedback instead of being left wondering what went wrong."],
  ],
  end: "Less confusion. More clarity. Smarter job hunting.",
  next: "Your next opportunity starts with SyncUp. 🚀",
  sign: "Team SyncUp",
} as const;

/* ---------- job matching (no AI) ---------- */

export interface MatchJob { jobId: string; title: string; skills: string[]; location: string; remote?: boolean }
export interface MatchProfile { skills?: string[]; current_designation?: string | null; location?: string | null }

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 2);

export function matchJob(u: MatchProfile, j: MatchJob): { score: number; shared: string[] } {
  const mine = new Set((u.skills ?? []).map((s) => s.toLowerCase()));
  const shared = j.skills.filter((s) => mine.has(s.toLowerCase()));
  const title = new Set(words(j.title));
  const role = words(u.current_designation ?? "").filter((w) => title.has(w)).length;
  const city = (u.location ?? "").split(",")[0].trim().toLowerCase();
  const near = j.remote || (!!city && j.location.toLowerCase().includes(city));
  // location alone never makes a match
  const fit = shared.length * 2 + role * 2;
  return { score: fit ? fit + (near ? 1 : 0) : 0, shared };
}

export const MATCH_MIN = 3;
export function rankJobs<J extends MatchJob>(u: MatchProfile, jobs: J[]): (J & { shared: string[]; score: number })[] {
  return jobs.map((j) => ({ ...j, ...matchJob(u, j) })).filter((j) => j.score >= MATCH_MIN).sort((a, b) => b.score - a.score);
}
