import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { apply } from "@/lib/jobs";

export const POST = handle(async (req: Request) => {
  const { jobId } = await json(req, z.object({ jobId: z.string().min(1).max(100) }));
  return apply(await requireUser(), jobId);
});
