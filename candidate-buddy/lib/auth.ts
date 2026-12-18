import "server-only";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { cols, type UserDoc } from "./db";
import { isDemo, isDemoSite } from "./demo";
import { HttpError } from "./http";

/**
 * INTEGRATION POINT: replace the body with SyncUp's session lookup. Return null when signed out.
 * Dev fallback: outside production, DEV_USER (a username) is treated as signed in.
 */
export async function getCurrentUser(): Promise<UserDoc | null> {
  if (!isDemo() || !process.env.DEV_USER) return null;
  const user = await (await cols()).users.findOne({ username: process.env.DEV_USER });
  if (!user || !isDemoSite()) return user;
  // shared demo: the same demo profile for everyone, but each visitor (proxy.ts) has their own applications
  const id = (await cookies()).get("demo_visitor")?.value;
  return id && /^[a-f0-9]{24}$/.test(id) ? { ...user, _id: new ObjectId(id), name: "Demo candidate" } : null;
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new HttpError(401, "Sign in required");
  return u;
}
