/**
 * EVERY SERVER CALL THE MASCOT MAKES IS IN THIS FILE.
 *
 * To connect it to another backend, keep these function names and return types and change only the
 * bodies. Nothing else in components/buddy/ calls fetch(). The working reference backend is in
 * app/api/me/ and lib/. Each call is for the signed-in candidate.
 */
import type { UpdateView } from "@/lib/buddy";
import type { UpdateWithJobs } from "@/lib/jobs";
import type { UpdateType } from "@/lib/rules";

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

export interface SyncState {
  unread: number; // the number on the red badge
  fresh: boolean; // true = something is new and the mascot hasn't reacted to it on any device
  hidden: boolean; // "Hide mascot" setting
  cheeks: boolean; // "Pink cheeks" setting
  dismissedUntil: string | null; // ISO date; quiet until then
}
export interface TrackEvent {
  event: "mascot_shown" | "mascot_opened" | "mascot_dismissed" | "mascot_cta_clicked" | "mascot_hidden";
  state: string; notificationType: UpdateType | null; page: string; device: "mobile" | "desktop";
}

async function call<T>(url: string, body?: unknown, method = "POST", keepalive = false): Promise<Result<T>> {
  try {
    const r = await fetch(url, { method, keepalive, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, data: j as T } : { ok: false, status: r.status, error: j.error || "Something went wrong" };
  } catch {
    return { ok: false, status: 0, error: "Looks like you're offline. Try again in a moment." };
  }
}

export const server = {
  /** Polled every 30s. active = someone is at this device (idle tabs must not start a new visit). */
  sync: (active: boolean) => call<SyncState>("/api/me/buddy/sync", { active }),
  /**
   * "I'm free to react: what should I show?" The server picks the most important new update, makes sure only
   * one device gets it, and decides if a bubble is allowed (bubble: false = animate and show the badge only).
   */
  announce: (quiet: boolean) => call<{ update: UpdateWithJobs | null; bubble: boolean }>("/api/me/buddy/announce", { quiet }),
  /** Marks updates as read and returns them: one by id, or "next" = the most important unread one. */
  markRead: (id: string) => call<{ updates: UpdateWithJobs[] }>("/api/me/buddy/open", { id }),
  /** The candidate closed an automatic bubble: stay quiet for 24 hours (Shortlisted still shows). */
  dismiss: () => call<{ dismissedUntil: string }>("/api/me/buddy/dismiss", {}),
  setPrefs: (p: { hidden?: boolean; cheeks?: boolean }) => call<{ hidden: boolean; cheeks: boolean }>("/api/me/buddy/prefs", p, "PATCH"),
  /** first: true = the first application of this person's life. Only then does the big message show. */
  apply: (jobId: string) => call<{ ok: true; alreadyApplied: boolean; first: boolean }>("/api/me/applications", { jobId }),
  /** All notifications, for the site's own bell, so they still work when the mascot is hidden. */
  updates: () => call<{ updates: UpdateView[] }>("/api/me/updates", undefined, "GET"),
  /** keepalive: the request survives the page change a button click starts. */
  track: (e: TrackEvent) => void call("/api/me/buddy/track", e, "POST", true),
  /** Development only. */
  simulate: (action: string) => call<{ ok?: boolean }>("/api/dev/simulate", { action }),
};
