import { conversationView, sessionForCandidate } from "@/lib/enquiries";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/me";

/** Candidate side of the same conversation id. */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ enquiryId: string }> }) => {
  const user = await requireUser(req);
  const { enquiryId } = await ctx.params;
  return conversationView(await sessionForCandidate(user, enquiryId), "candidate");
});
