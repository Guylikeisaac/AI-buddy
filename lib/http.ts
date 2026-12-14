import "server-only";
import { z } from "zod";
import { HttpError } from "./enquiries";

/** wraps a route handler: JSON errors, no stack traces to clients, no caching of personal data */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A) => {
    try {
      const data = await fn(...args);
      return Response.json(data, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message, code: e.code }, { status: e.status, headers: { "Cache-Control": "no-store" } });
      if (e instanceof z.ZodError) return Response.json({ error: "Invalid request", issues: e.issues.map((i) => i.message) }, { status: 400 });
      console.error(e);
      return Response.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

export async function json<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  if (Number(req.headers.get("content-length") || 0) > 8_000) throw new HttpError(413, "Request too large");
  const body = await req.json().catch(() => { throw new HttpError(400, "Body must be JSON"); });
  return schema.parse(body);
}
