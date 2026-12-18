import { z } from "zod";
import { revokeGuestAccess } from "@/lib/enquiries";
import { handle, json } from "@/lib/http";
import { requireUser } from "@/lib/me";

const Body = z.object({ revoked: z.boolean() });

/** Candidate revokes (or restores) every guest link for this conversation. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ enquiryId: string }> }) => {
  const user = await requireUser(req);
  const { enquiryId } = await ctx.params;
  return revokeGuestAccess(user, enquiryId, (await json(req, Body)).revoked);
});
