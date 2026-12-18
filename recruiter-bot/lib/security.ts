import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { cols, type Channel } from "./db";

/* ---------- tokens & ids ---------- */

/** 256-bit unguessable guest token, URL-safe. Only its hash is stored. */
export const newGuestToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newSessionId = () => randomBytes(16).toString("hex");
export const newEnquiryId = () => "ENQ-" + randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
export const guestLinkTtlMs = () => Number(process.env.GUEST_LINK_TTL_DAYS || 30) * 86_400_000;
export const guestUrl = (token: string) => `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}/c/${token}`;

/** keyed hash for rate-limit buckets so raw IPs / contacts are not stored there */
export function keyedHash(v: string) {
  return createHmac("sha256", process.env.HASH_SECRET || "dev-secret").update(v).digest("hex").slice(0, 32);
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("x-real-ip") || "0.0.0.0").trim();
}

/* ---------- contact validation (spec §3, §9) ---------- */

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const DISPOSABLE = new Set(["mailinator.com", "tempmail.com", "10minutemail.com", "guerrillamail.com", "yopmail.com"]);

export function normaliseContact(channel: Channel, raw: string): string | null {
  const v = raw.trim();
  if (channel === "email") {
    const e = v.toLowerCase();
    if (!EMAIL_RE.test(e) || e.length > 254) return null;
    if (DISPOSABLE.has(e.split("@")[1])) return null;
    return e;
  }
  let p = v.replace(/[\s\-().]/g, "");
  if (/^\d{10}$/.test(p)) p = "+91" + p; // SyncUp default region
  if (p.startsWith("00")) p = "+" + p.slice(2);
  return /^\+[1-9]\d{9,14}$/.test(p) ? p : null;
}

export function maskContact(channel: Channel, c: string) {
  if (channel === "email") {
    const [u, d] = c.split("@");
    return `${u[0]}***@${d}`;
  }
  return c.replace(/^(\+\d{1,3})\d+(\d{4})$/, "$1 ******$2");
}

/* ---------- rate limiting: fixed window counters in Mongo (TTL index cleans up) ---------- */

export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const { rateLimits } = await cols();
  const windowStart = Math.floor(Date.now() / 1000 / windowSec);
  const id = `${key}:${windowStart}`;
  const doc = await rateLimits.findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((windowStart + 1) * windowSec * 1000) } },
    { upsert: true, returnDocument: "after" },
  );
  return (doc?.count ?? 1) <= limit;
}

/* ---------- text hygiene ---------- */

export function cleanText(s: string, max: number) {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

/** crude spam signal: links / contact info / repeated chars in a recruiter question */
export function looksLikeSpam(q: string) {
  return /(https?:\/\/|www\.)\S+/i.test(q) || /(.)\1{9,}/.test(q);
}
