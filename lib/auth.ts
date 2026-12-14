import "server-only";
import { cols, type UserDoc } from "./db";

/**
 * INTEGRATION POINT: replace the body with SyncUp's existing session lookup
 * (e.g. read your auth cookie / JWT and load the user). Must return null when signed out.
 *
 * Dev fallback: outside production, DEV_USER (a username) is treated as signed in,
 * so /inbox works locally without the real auth stack.
 */
export async function getCurrentUser(_req?: Request): Promise<UserDoc | null> {
  const { users } = await cols();
  if (process.env.NODE_ENV !== "production" && process.env.DEV_USER) {
    return users.findOne({ username: process.env.DEV_USER });
  }
  return null;
}
