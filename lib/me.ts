import "server-only";
import { getCurrentUser } from "./auth";
import { HttpError } from "./enquiries";

export async function requireUser(req: Request) {
  const u = await getCurrentUser(req);
  if (!u) throw new HttpError(401, "Sign in required");
  return u;
}
