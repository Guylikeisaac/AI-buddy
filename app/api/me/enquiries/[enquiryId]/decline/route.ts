import { declineEnquiry } from "@/lib/enquiries";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/me";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ enquiryId: string }> }) => {
  const user = await requireUser(req);
  const { enquiryId } = await ctx.params;
  return declineEnquiry(user, enquiryId);
});
