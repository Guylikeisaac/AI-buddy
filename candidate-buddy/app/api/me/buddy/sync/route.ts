import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { sync } from "@/lib/buddy";
import { handle, json } from "@/lib/http";

export const POST = handle(async (req: Request) => {
  const { active } = await json(req, z.object({ active: z.boolean() }));
  return sync(await requireUser(), active);
});
