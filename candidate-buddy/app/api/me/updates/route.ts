import { requireUser } from "@/lib/auth";
import { listUpdates } from "@/lib/buddy";
import { handle } from "@/lib/http";

/** Every notification, with or without the mascot. */
export const GET = handle(async () => ({ updates: await listUpdates(await requireUser()) }));
