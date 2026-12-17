import "server-only";
import { MongoClient, type Db, type ObjectId } from "mongodb";

/* ---------- collection shapes (spec §7) ---------- */

export type Channel = "email" | "whatsapp";
export type EnquiryStatus = "pending" | "answered" | "declined";
/** public: anyone can see it. on_request: bot offers to ask the candidate. hidden: never mentioned. */
export type Visibility = "public" | "on_request" | "hidden";

/** Your existing users/profile document. Only the fields the bot reads are listed. */
export interface UserDoc {
  _id: ObjectId;
  username: string;
  name: string;
  email: string;
  current_company?: string | null;
  current_designation?: string | null;
  total_experience?: string | null;
  skills?: string[];
  education?: string | null;
  notice_period?: string | null;
  expected_ctc?: string | null;
  relocation?: string | null;
  availability?: string | null;
  location?: string | null;
  /** per-field sharing control; missing = public */
  field_visibility?: Partial<Record<string, Visibility>>;
}

export interface ProfileEnquiryDoc {
  _id?: ObjectId;
  enquiryId: string; // ENQ-XXXXXX, shown to people
  candidateId: ObjectId;
  sessionId: string;
  field: string | null; // null = free-form question
  question: string;
  channel: Channel;
  contact: string; // normalised email / E.164 phone; never returned to clients unmasked
  contactMasked: string;
  status: EnquiryStatus;
  ipHash: string;
  createdAt: Date;
  updatedAt: Date;
  answeredAt?: Date;
}

export interface ChatSessionDoc {
  _id?: ObjectId;
  sessionId: string; // conversation id shared by both interfaces
  candidateId: ObjectId;
  enquiryId: string;
  participants: {
    candidate: { userId: ObjectId };
    recruiter: { channel: Channel; contactMasked: string };
  };
  /** sha256 hashes of issued guest links (one per delivery); raw tokens are never stored */
  guestTokens: { hash: string; expiresAt: Date; createdAt: Date; via: "chat" | Channel }[];
  /** set by the candidate: kills every guest link for this conversation */
  guestAccessRevokedAt?: Date | null;
  createdAt: Date;
  lastMessageAt: Date;
}

export interface ChatMessageDoc {
  _id?: ObjectId;
  sessionId: string;
  sender: "recruiter" | "candidate" | "system";
  text: string;
  createdAt: Date;
}

export interface EnquiryResponseDoc {
  _id?: ObjectId;
  enquiryId: string;
  candidateId: ObjectId;
  answer: string;
  savedToProfile: boolean;
  createdAt: Date;
}

export interface NotificationLogDoc {
  _id?: ObjectId;
  enquiryId: string;
  sessionId: string;
  recipient: "candidate" | "recruiter";
  channel: "in_app" | "email" | "whatsapp";
  event: "enquiry_created" | "enquiry_answered" | "enquiry_declined";
  to: string; // masked
  status: "sent" | "failed" | "skipped";
  providerMessageId?: string;
  error?: string;
  read?: boolean; // in_app only
  createdAt: Date;
}

export interface RateLimitDoc {
  _id: string; // bucket key
  count: number;
  expiresAt: Date;
}

/* ---------- connection (cached across hot reloads / warm invocations) ---------- */

const g = globalThis as unknown as { _mongo?: Promise<MongoClient> };

export async function db(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  // drop a failed connection so the next request retries instead of reusing the rejection
  g._mongo ??= new MongoClient(uri).connect().catch((err) => {
    g._mongo = undefined;
    throw err;
  });
  return (await g._mongo).db(process.env.MONGODB_DB || "syncup");
}

export async function cols() {
  const d = await db();
  return {
    users: d.collection<UserDoc>("users"),
    enquiries: d.collection<ProfileEnquiryDoc>("ProfileEnquiries"),
    sessions: d.collection<ChatSessionDoc>("ChatSessions"),
    messages: d.collection<ChatMessageDoc>("ChatMessages"),
    responses: d.collection<EnquiryResponseDoc>("EnquiryResponses"),
    logs: d.collection<NotificationLogDoc>("NotificationLogs"),
    rateLimits: d.collection<RateLimitDoc>("RateLimits"),
  };
}
