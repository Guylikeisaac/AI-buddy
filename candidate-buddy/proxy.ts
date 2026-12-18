import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/** SHARED DEMO SITE ONLY (DEMO_SITE=1): gives every visitor their own anonymous demo account, so they don't disturb each other. Delete with the demo. */
export function proxy(req: NextRequest) {
  if (process.env.DEMO_SITE !== "1" || req.cookies.has("demo_visitor")) return NextResponse.next();
  const id = randomBytes(12).toString("hex");
  req.cookies.set("demo_visitor", id); // so this very request already sees it
  const res = NextResponse.next({ request: { headers: req.headers } });
  res.cookies.set("demo_visitor", id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 86_400 });
  return res;
}

export const config = { matcher: ["/", "/jobs", "/playground"] };
