import { z } from "zod";
import { askProfile } from "@/lib/enquiries";
import { handle, json } from "@/lib/http";
import { clientIp } from "@/lib/security";

const Body = z.object({ question: z.string().min(1).max(300) });

/** Phase 1: map the question to profile fields and answer from the DB. No AI. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ username: string }> }) => {
  const { username } = await ctx.params;
  const { question } = await json(req, Body);
  return askProfile(username, question, clientIp(req));
});
