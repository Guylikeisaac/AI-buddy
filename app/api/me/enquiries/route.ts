import { listInbox, markInboxRead } from "@/lib/enquiries";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/me";

/** Candidate: Profile Enquiries inbox */
export const GET = handle(async (req: Request) => listInbox(await requireUser(req)));

/** Candidate: mark in-app notifications read */
export const PATCH = handle(async (req: Request) => {
  await markInboxRead(await requireUser(req));
  return { ok: true };
});
