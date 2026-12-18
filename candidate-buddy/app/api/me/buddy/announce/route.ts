import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { announce } from "@/lib/buddy";
import { handle, json } from "@/lib/http";
import { withJobs } from "@/lib/jobs";

export const POST = handle(async (req: Request) => {
  const { quiet } = await json(req, z.object({ quiet: z.boolean() }));
  const user = await requireUser();
  const r = await announce(user, quiet);
  return { bubble: r.bubble, update: r.update && await withJobs(user, r.update) };
});
