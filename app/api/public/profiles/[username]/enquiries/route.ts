import { z } from "zod";
import { createEnquiry, HttpError } from "@/lib/enquiries";
import { handle, json } from "@/lib/http";
import { clientIp } from "@/lib/security";

const Body = z.object({
  question: z.string().min(3).max(300),
  field: z.string().max(40).nullable(),
  channel: z.enum(["email", "whatsapp"]),
  contact: z.string().min(5).max(254),
  website: z.string().optional(), // honeypot: real users never fill this
});

/** Phase 2: guest recruiter requests missing info. No account needed. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ username: string }> }) => {
  const { username } = await ctx.params;
  const b = await json(req, Body);
  if (b.website) throw new HttpError(400, "Invalid request", "spam");
  return createEnquiry({ username, question: b.question, field: b.field, channel: b.channel, contact: b.contact, ip: clientIp(req) });
});
