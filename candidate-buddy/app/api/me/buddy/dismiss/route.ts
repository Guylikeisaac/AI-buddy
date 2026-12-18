import { requireUser } from "@/lib/auth";
import { dismiss } from "@/lib/buddy";
import { handle } from "@/lib/http";

export const POST = handle(async () => dismiss(await requireUser()));
