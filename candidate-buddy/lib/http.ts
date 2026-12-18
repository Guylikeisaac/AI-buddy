import "server-only";
import { z } from "zod";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const noStore = { "Cache-Control": "no-store" };

/** wraps a route handler: JSON errors, no stack traces to clients, no caching of personal data */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A) => {
    try {
      return Response.json(await fn(...args), { headers: noStore });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status, headers: noStore });
      if (e instanceof z.ZodError) return Response.json({ error: "Invalid request", issues: e.issues.map((i) => i.message) }, { status: 400, headers: noStore });
      console.error(e);
      return Response.json({ error: "Something went wrong" }, { status: 500, headers: noStore });
    }
  };
}

export async function json<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  if (Number(req.headers.get("content-length") || 0) > 8_000) throw new HttpError(413, "Request too large");
  const body = await req.json().catch(() => { throw new HttpError(400, "Body must be JSON"); });
  return schema.parse(body);
}
