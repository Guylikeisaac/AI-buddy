import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { cols } from "@/lib/db";
import { HttpError, handle, json } from "@/lib/http";
import { decide, profileViewed, refreshMatches } from "@/lib/jobs";

const username = z.string().min(1).max(100);
const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("profile_viewed"), username, viewerId: z.string().min(1).max(100) }),
  z.object({ type: z.literal("shortlisted"), username, jobId: z.string().min(1).max(100) }),
  z.object({ type: z.literal("not_selected"), username, jobId: z.string().min(1).max(100) }),
  z.object({ type: z.literal("new_matches"), username }),
]);
const digest = (s: string) => createHash("sha256").update(s).digest();

/** Server-to-server: SyncUp's backend reports what happened. Never call this from a browser. */
export const POST = handle(async (req: Request) => {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) throw new HttpError(404, "Not found");
  if (!timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) throw new HttpError(401, "Unauthorized");
  const e = await json(req, Body);
  const user = await (await cols()).users.findOne({ username: e.username });
  if (!user) throw new HttpError(404, "User not found");
  switch (e.type) {
    case "profile_viewed": return profileViewed(user, e.viewerId);
    case "new_matches": return refreshMatches(user);
    default: return decide(user, e.jobId, e.type);
  }
});
