import "server-only";

import { cols, type Channel, type ChatSessionDoc, type UserDoc } from "./db";
import { LABELS, isProfileField, matchFields, type ProfileField } from "./questionMap";
import { notifyCandidate, notifyRecruiter } from "./notify";
import {
  cleanText, guestLinkTtlMs, guestUrl, hashToken, keyedHash, looksLikeSpam, maskContact,
  newEnquiryId, newGuestToken, newSessionId, normaliseContact, rateLimit,
} from "./security";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

/* ---------- public profile view (only what the candidate allows) ---------- */

export type FieldState = { field: ProfileField; label: string; state: "answered"; value: string | string[] } | { field: ProfileField; label: string; state: "missing" } | { field: ProfileField; label: string; state: "hidden" };

export function fieldState(user: UserDoc, field: ProfileField): FieldState {
  const label = LABELS[field];
  const vis = user.field_visibility?.[field] ?? "public";
  if (vis === "hidden") return { field, label, state: "hidden" };
  const v = user[field];
  const empty = v == null || v === "" || (Array.isArray(v) && v.length === 0);
  if (vis === "on_request" || empty) return { field, label, state: "missing" };
  return { field, label, state: "answered", value: v as string | string[] };
}

export async function findPublicUser(username: string) {
  const { users } = await cols();
  const u = await users.findOne({ username: username.toLowerCase() });
  if (!u) throw new HttpError(404, "Profile not found");
  return u;
}

/* ---------- Phase 1: answer from profile ---------- */

export async function askProfile(username: string, rawQuestion: string, ip: string) {
  const question = cleanText(rawQuestion, 300);
  if (!question) throw new HttpError(400, "Question is empty");
  if (!(await rateLimit(`ask:${keyedHash(ip)}`, 60, 60))) throw new HttpError(429, "Too many questions. Please slow down.", "rate_limited");
  const user = await findPublicUser(username);
  const hits = matchFields(question);
  return {
    name: user.name,
    question,
    // hidden fields are reported as "missing" only if the candidate allows requests; hidden = treat as unknown
    results: hits.map((h) => fieldState(user, h.field)).filter((r) => r.state !== "hidden"),
    matched: hits.length > 0,
  };
}

/* ---------- Phase 2: create enquiry ---------- */

export async function createEnquiry(input: {
  username: string; question: string; field: string | null; channel: Channel; contact: string; ip: string;
}) {
  const question = cleanText(input.question, 300);
  if (question.length < 3) throw new HttpError(400, "Question is too short");
  if (looksLikeSpam(question)) throw new HttpError(400, "Links aren’t allowed in questions", "spam");
  const field = input.field === null ? null : isProfileField(input.field) ? input.field : null;

  const contact = normaliseContact(input.channel, input.contact);
  if (!contact) throw new HttpError(400, input.channel === "email" ? "That email address doesn’t look valid" : "That WhatsApp number doesn’t look valid", "bad_contact");

  const user = await findPublicUser(input.username);
  if (field && fieldState(user, field).state === "hidden") throw new HttpError(403, "This information isn’t available");

  const ipKey = keyedHash(input.ip), contactKey = keyedHash(contact);
  const ok =
    (await rateLimit(`enq:ip:${ipKey}`, 5, 600)) &&
    (await rateLimit(`enq:contact:${contactKey}`, 10, 86_400)) &&
    (await rateLimit(`enq:cand:${user._id}:${contactKey}`, 3, 3_600)) &&
    (await rateLimit(`enq:candtotal:${user._id}`, 50, 86_400));
  if (!ok) throw new HttpError(429, "That’s a lot of requests in a short time. Please try again later.", "rate_limited");

  const { enquiries, sessions, messages } = await cols();
  const dup = await enquiries.findOne({
    candidateId: user._id, contact, status: "pending",
    ...(field ? { field } : { question: { $regex: `^${question.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }),
  });
  if (dup) throw new HttpError(409, `You already asked this. Enquiry ${dup.enquiryId} is waiting for a reply.`, "duplicate");

  const now = new Date();
  const enquiryId = newEnquiryId();
  const sessionId = newSessionId();
  const token = newGuestToken();
  const contactMasked = maskContact(input.channel, contact);

  const enq = {
    enquiryId, candidateId: user._id, sessionId, field, question, channel: input.channel,
    contact, contactMasked, status: "pending" as const, ipHash: ipKey, createdAt: now, updatedAt: now,
  };
  await enquiries.insertOne(enq);
  await sessions.insertOne({
    sessionId, candidateId: user._id, enquiryId,
    participants: { candidate: { userId: user._id }, recruiter: { channel: input.channel, contactMasked } },
    guestTokens: [{ hash: hashToken(token), expiresAt: new Date(now.getTime() + guestLinkTtlMs()), createdAt: now, via: "chat" }],
    guestAccessRevokedAt: null, createdAt: now, lastMessageAt: now,
  });
  await messages.insertMany([
    { sessionId, sender: "recruiter", text: question, createdAt: now },
    { sessionId, sender: "system", text: `Enquiry ${enquiryId} sent to ${user.name}. Reply will go to ${contactMasked}.`, createdAt: new Date(now.getTime() + 1) },
  ]);

  // don't make the recruiter wait on SMTP; errors are captured in NotificationLogs
  notifyCandidate(enq, user).catch((e) => console.error("notifyCandidate", e));

  return { enquiryId, conversationUrl: guestUrl(token), channel: input.channel, contactMasked };
}

/* ---------- guest access ---------- */

export async function sessionByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new HttpError(404, "Link not found");
  const { sessions } = await cols();
  const s = await sessions.findOne({ "guestTokens.hash": hashToken(token) });
  if (!s) throw new HttpError(404, "Link not found");
  const t = s.guestTokens.find((x) => x.hash === hashToken(token))!;
  if (s.guestAccessRevokedAt) throw new HttpError(410, "This link was revoked by the candidate", "revoked");
  if (t.expiresAt < new Date()) throw new HttpError(410, "This link has expired", "expired");
  return s;
}

export async function conversationView(session: ChatSessionDoc, viewer: "recruiter" | "candidate") {
  const { enquiries, messages, users, logs } = await cols();
  const [enq, msgs, cand] = await Promise.all([
    enquiries.findOne({ enquiryId: session.enquiryId }),
    messages.find({ sessionId: session.sessionId }).sort({ createdAt: 1 }).limit(200).toArray(),
    users.findOne({ _id: session.candidateId }, { projection: { name: 1, username: 1 } }),
  ]);
  const delivery = await logs
    .find({ sessionId: session.sessionId, recipient: "recruiter" }, { projection: { channel: 1, status: 1, event: 1, createdAt: 1 } })
    .sort({ createdAt: 1 }).toArray();
  return {
    enquiryId: session.enquiryId,
    status: enq?.status ?? "pending",
    candidate: { name: cand?.name ?? "Candidate", username: cand?.username },
    recruiter: session.participants.recruiter, // masked only
    viewer,
    messages: msgs.map((m) => ({ id: String(m._id), sender: m.sender, text: m.text, at: m.createdAt.toISOString() })),
    delivery: delivery.map((d) => ({ channel: d.channel, status: d.status, event: d.event, at: d.createdAt.toISOString() })),
  };
}

/* ---------- candidate inbox ---------- */

export async function listInbox(user: UserDoc) {
  const { enquiries, sessions, logs } = await cols();
  const list = await enquiries.find({ candidateId: user._id }).sort({ createdAt: -1 }).limit(100).toArray();
  const sess = await sessions.find({ sessionId: { $in: list.map((e) => e.sessionId) } }, { projection: { sessionId: 1, guestAccessRevokedAt: 1 } }).toArray();
  const revoked = new Map(sess.map((s) => [s.sessionId, !!s.guestAccessRevokedAt]));
  const unread = await logs.countDocuments({ recipient: "candidate", channel: "in_app", to: user.username, read: false });
  const { responses } = await cols();
  const answers = await responses.find({ enquiryId: { $in: list.map((e) => e.enquiryId) } }).toArray();
  const ans = new Map(answers.map((a) => [a.enquiryId, a.answer]));
  return {
    unread,
    enquiries: list.map((e) => ({
      enquiryId: e.enquiryId, question: e.question, field: e.field, fieldLabel: e.field ? LABELS[e.field as ProfileField] : null,
      channel: e.channel, contactMasked: e.contactMasked, status: e.status,
      createdAt: e.createdAt.toISOString(), answer: ans.get(e.enquiryId) ?? null, linkRevoked: revoked.get(e.sessionId) ?? false,
    })),
  };
}

export async function markInboxRead(user: UserDoc) {
  const { logs } = await cols();
  await logs.updateMany({ recipient: "candidate", channel: "in_app", to: user.username, read: false }, { $set: { read: true } });
}

async function ownEnquiry(user: UserDoc, enquiryId: string) {
  const { enquiries } = await cols();
  const e = await enquiries.findOne({ enquiryId, candidateId: user._id });
  if (!e) throw new HttpError(404, "Enquiry not found");
  return e;
}

/** mint an extra guest link for a delivery (raw tokens are never stored, so each message gets its own) */
async function issueLink(sessionId: string, via: Channel) {
  const { sessions } = await cols();
  const token = newGuestToken(), now = new Date();
  await sessions.updateOne({ sessionId }, { $push: { guestTokens: { hash: hashToken(token), expiresAt: new Date(now.getTime() + guestLinkTtlMs()), createdAt: now, via } } });
  return guestUrl(token);
}

export async function replyToEnquiry(user: UserDoc, enquiryId: string, rawAnswer: string, saveToProfile: boolean) {
  const answer = cleanText(rawAnswer, 800);
  if (!answer) throw new HttpError(400, "Reply is empty");
  const enq = await ownEnquiry(user, enquiryId);
  if (enq.status !== "pending") throw new HttpError(409, `This enquiry is already ${enq.status}`);

  const { enquiries, messages, responses, sessions, users } = await cols();
  const now = new Date();
  // atomic transition guards against double submit
  const upd = await enquiries.updateOne({ _id: enq._id, status: "pending" }, { $set: { status: "answered", answeredAt: now, updatedAt: now } });
  if (!upd.modifiedCount) throw new HttpError(409, "This enquiry was already handled");

  const save = !!saveToProfile && !!enq.field && isProfileField(enq.field);
  await Promise.all([
    responses.insertOne({ enquiryId, candidateId: user._id, answer, savedToProfile: save, createdAt: now }),
    messages.insertOne({ sessionId: enq.sessionId, sender: "candidate", text: answer, createdAt: now }),
    sessions.updateOne({ sessionId: enq.sessionId }, { $set: { lastMessageAt: now } }),
    save ? users.updateOne({ _id: user._id }, { $set: { [enq.field as string]: answer } }) : null,
  ]);
  const link = await issueLink(enq.sessionId, enq.channel);
  const r = await notifyRecruiter(enq, user, link, answer);
  return { ok: true, delivery: r.status, savedToProfile: save };
}

export async function declineEnquiry(user: UserDoc, enquiryId: string) {
  const enq = await ownEnquiry(user, enquiryId);
  if (enq.status !== "pending") throw new HttpError(409, `This enquiry is already ${enq.status}`);
  const { enquiries, messages } = await cols();
  const now = new Date();
  const upd = await enquiries.updateOne({ _id: enq._id, status: "pending" }, { $set: { status: "declined", updatedAt: now } });
  if (!upd.modifiedCount) throw new HttpError(409, "This enquiry was already handled");
  await messages.insertOne({ sessionId: enq.sessionId, sender: "system", text: `${user.name} chose not to share this information.`, createdAt: now });
  const link = await issueLink(enq.sessionId, enq.channel);
  const r = await notifyRecruiter(enq, user, link, null);
  return { ok: true, delivery: r.status };
}

export async function revokeGuestAccess(user: UserDoc, enquiryId: string, revoke: boolean) {
  const enq = await ownEnquiry(user, enquiryId);
  const { sessions } = await cols();
  await sessions.updateOne({ sessionId: enq.sessionId, candidateId: user._id }, { $set: { guestAccessRevokedAt: revoke ? new Date() : null } });
  return { ok: true, revoked: revoke };
}

export async function sessionForCandidate(user: UserDoc, enquiryId: string) {
  const enq = await ownEnquiry(user, enquiryId);
  const { sessions } = await cols();
  const s = await sessions.findOne({ sessionId: enq.sessionId });
  if (!s) throw new HttpError(404, "Conversation not found");
  return s;
}

