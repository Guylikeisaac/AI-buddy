/**
 * HOW THE REST OF THE SITE TALKS TO THE MASCOT.
 *
 *   applyTo(job)          use as the onClick of any Apply button: saves it, then the mascot celebrates (big message the first time only)
 *   mascot.refresh()      something changed on the server, check now instead of waiting for the next poll
 *   mascot.promo()        show "what else SyncUp can do" in the middle of the screen
 *   mascot.setHidden(true) the "Hide mascot" switch for your Settings page
 *   mascot.play("hover")  play one animation without any message
 *
 * These are window events, so they are safe to call when the mascot is hidden or hasn't loaded yet.
 */
import type { UpdateType } from "@/lib/rules";
import { server, type TrackEvent } from "./server";

export const REFRESH = "buddy:refresh";
export const PLAY = "buddy:play";
export const PROMO_EVENT = "buddy:promo";
export const APPLIED = "buddy:applied"; // sent after an application went through; listen to it if you need to

const send = (name: string, detail?: unknown) => { window.dispatchEvent(new CustomEvent(name, { detail })); };

export const mascot = {
  refresh: () => send(REFRESH),
  promo: () => send(PROMO_EVENT),
  setHidden: async (hidden: boolean) => {
    const r = await server.setPrefs({ hidden });
    if (r.ok && hidden) track("mascot_hidden", "idle");
    send(REFRESH);
  },
  play: (animation: string) => send(PLAY, animation),
};

export const isMobile = () => matchMedia("(max-width: 640px)").matches;

export function track(event: TrackEvent["event"], state: string, notificationType: UpdateType | null = null) {
  // path only: query strings can carry personal data
  server.track({ event, state, notificationType, page: location.pathname, device: isMobile() ? "mobile" : "desktop" });
}

/** Apply from anywhere. Jobs on other sites also open the company's page in a new tab. */
export async function applyTo(job: { jobId: string; external: boolean; url: string | null }) {
  // must happen inside the click, before any await, or popup blockers stop it
  if (job.external && job.url) window.open(job.url, "_blank", "noopener,noreferrer");
  const r = await server.apply(job.jobId);
  if (r.ok) {
    if (r.data.first) mascot.refresh(); // the big "Applied successfully!" message, once per person
    else mascot.play("applied"); // every later application: a small cheer where it hangs, no message
    send(APPLIED);
  }
  return r;
}
