import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { UPDATE_TYPES } from "@/lib/rules";

const Body = z.object({
  event: z.enum(["mascot_shown", "mascot_opened", "mascot_dismissed", "mascot_cta_clicked", "mascot_hidden"]),
  state: z.string().max(30),
  notificationType: z.enum(UPDATE_TYPES).nullable(),
  page: z.string().max(200),
  device: z.enum(["mobile", "desktop"]),
});

/** INTEGRATION POINT: forward to your analytics tool here if you have one. */
export const POST = handle(async (req: Request) => {
  const body = await json(req, Body);
  const user = await requireUser();
  await (await cols()).events.insertOne({ ...body, userId: user._id, createdAt: new Date() });
  return { ok: true };
});
