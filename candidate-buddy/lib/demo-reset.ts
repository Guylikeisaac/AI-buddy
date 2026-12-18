import "server-only";
import { headers } from "next/headers";
import { cols, type UserDoc } from "./db";
import { isDemo } from "./demo";

/** DEMO ONLY. Forgets the dev user's applications, notifications and mascot settings. */
export async function resetDemo(user: UserDoc) {
  const { applications, updates, states } = await cols();
  const userId = user._id;
  await Promise.all([applications.deleteMany({ userId }), updates.deleteMany({ userId }), states.deleteOne({ _id: userId })]);
}

/**
 * DEMO ONLY. Every refresh starts the demo again, so "Applied" turns back into "Fast Apply".
 * Only a real page load is a "document" request; clicking through the app is not, so the flow itself is never reset.
 * Never runs in production: there, an application stays applied. Delete the two calls in app/ when you use real pages.
 */
export async function resetDemoOnRefresh(user: UserDoc) {
  if (!isDemo()) return;
  if ((await headers()).get("sec-fetch-dest") === "document") await resetDemo(user);
}
