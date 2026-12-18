import { conversationView, sessionByToken } from "@/lib/enquiries";
import { handle } from "@/lib/http";
import { keyedHash, rateLimit, clientIp } from "@/lib/security";
import { HttpError } from "@/lib/enquiries";

/** Guest recruiter reads only the conversation their token belongs to. */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  if (!(await rateLimit(`guest:${keyedHash(clientIp(req))}`, 120, 60))) throw new HttpError(429, "Too many requests");
  const { token } = await ctx.params;
  return conversationView(await sessionByToken(token), "recruiter");
});
