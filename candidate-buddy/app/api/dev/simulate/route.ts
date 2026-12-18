import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-reset";
import { HttpError, handle, json } from "@/lib/http";
import { apply, decide, matchedJobs, profileViewed, refreshMatches } from "@/lib/jobs";

const Body = z.object({ action: z.enum(["profile_viewed", "shortlisted", "not_selected", "new_matches", "new_visit", "demo_ready", "reset"]) });

/** Playground only: raises real events for the signed-in dev user. Does not exist in production. */
export const POST = handle(async (req: Request) => {
  if (!isDemo()) throw new HttpError(404, "Not found");
  const { action } = await json(req, Body);
  const user = await requireUser();
  const { applications, updates, states } = await cols();
  const userId = user._id;
  switch (action) {
    case "profile_viewed": return profileViewed(user, randomUUID());
    case "new_matches":
      await states.updateOne({ _id: userId }, { $set: { knownMatches: [] } });
      await updates.deleteMany({ userId, type: "new_matches" });
      return refreshMatches(user);
    case "new_visit": await states.updateOne({ _id: userId }, { $set: { visit: null } }); return { ok: true };
    // demo buttons: lift the visit limit and any dismissal so the result always shows
    case "demo_ready": await states.updateOne({ _id: userId }, { $set: { visit: null, dismissedUntil: null, hidden: false } }); return { ok: true };
    case "reset":
      await resetDemo(user);
      return { ok: true };
    default: {
      let app = await applications.findOne({ userId, status: "applied" }, { sort: { createdAt: -1 } });
      if (!app) {
        const job = (await matchedJobs(user)).find((j) => !j.applied);
        if (!job) throw new HttpError(409, "No open job left to decide on. Press Reset first.");
        await apply(user, job.jobId);
        // the decision is the event being simulated, not this application
        await updates.deleteOne({ userId, dedupeKey: `applied:${job.jobId}` });
        app = await applications.findOne({ userId, jobId: job.jobId });
      }
      return decide(user, app!.jobId, action);
    }
  }
});
