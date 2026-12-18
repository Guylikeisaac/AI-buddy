import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { openBubble } from "@/lib/buddy";
import { handle, json } from "@/lib/http";
import { withJobs } from "@/lib/jobs";

const Body = z.object({ id: z.string().regex(/^([a-f0-9]{24}|next)$/).optional() });

export const POST = handle(async (req: Request) => {
  const { id } = await json(req, Body);
  const user = await requireUser();
  const { updates } = await openBubble(user, id);
  return { updates: await Promise.all(updates.map((u, i) => (i === 0 ? withJobs(user, u) : { ...u, jobs: [] }))) };
});
