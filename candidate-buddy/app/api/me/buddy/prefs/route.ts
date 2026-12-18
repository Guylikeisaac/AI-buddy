import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { setPrefs } from "@/lib/buddy";
import { handle, json } from "@/lib/http";

const Body = z.object({ hidden: z.boolean().optional(), cheeks: z.boolean().optional() });

export const PATCH = handle(async (req: Request) => {
  const body = await json(req, Body);
  return setPrefs(await requireUser(), body);
});
