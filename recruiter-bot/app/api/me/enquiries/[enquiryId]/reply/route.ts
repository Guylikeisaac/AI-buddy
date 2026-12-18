import { z } from "zod";
import { replyToEnquiry } from "@/lib/enquiries";
import { handle, json } from "@/lib/http";
import { requireUser } from "@/lib/me";

const Body = z.object({ answer: z.string().min(1).max(800), saveToProfile: z.boolean().default(false) });

export const POST = handle(async (req: Request, ctx: { params: Promise<{ enquiryId: string }> }) => {
  const user = await requireUser(req);
  const { enquiryId } = await ctx.params;
  const b = await json(req, Body);
  return replyToEnquiry(user, enquiryId, b.answer, b.saveToProfile);
});
