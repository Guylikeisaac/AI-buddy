import "server-only";
import { MongoClient, type Db, type ObjectId } from "mongodb";
import type { UpdatePayload, UpdateType } from "./rules";

/** SyncUp's existing user document (shared with the recruiter bot). Only the fields read here are listed. */
export interface UserDoc {
  _id: ObjectId;
  username: string;
  name: string;
  current_company?: string | null;
  current_designation?: string | null;
  total_experience?: string | null;
  skills?: string[];
  education?: string | null;
  notice_period?: string | null;
  expected_ctc?: string | null;
  location?: string | null;
}

export interface JobDoc {
  jobId: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  skills: string[];
  source: "syncup" | "external";
  url?: string; // external only
  type: string;
  exp: string;
  salary: string;
  level: string;
  about: string;
  duties: string[];
  postedAt: Date;
}

export type ApplicationStatus = "applied" | "shortlisted" | "not_selected";
export interface ApplicationDoc {
  userId: ObjectId;
  jobId: string;
  title: string;
  company: string;
  source: JobDoc["source"];
  status: ApplicationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateDoc {
  _id?: ObjectId;
  userId: ObjectId;
  type: UpdateType;
  payload: UpdatePayload;
  /** same real-world event twice = one update */
  dedupeKey: string;
  createdAt: Date;
  readAt: Date | null;
  /** set once the mascot has reacted on any device, so no other device replays it */
  announcedAt: Date | null;
}

/** One per user, shared by all their devices: this is what makes the limits survive refreshes. */
export interface BuddyStateDoc {
  _id: ObjectId; // user id
  hidden: boolean;
  cheeks: boolean;
  dismissedUntil: Date | null;
  visit: { startedAt: Date; lastSeenAt: Date; autoUsed: boolean } | null;
  knownMatches: string[];
  /** "Applied successfully! Here are 5 more..." has been given out. Once per person, for life. */
  firstApplyDone?: boolean;
}

export interface BuddyEventDoc {
  userId: ObjectId;
  event: string;
  state: string;
  notificationType: UpdateType | null;
  page: string;
  device: "mobile" | "desktop";
  createdAt: Date;
}

const g = globalThis as unknown as { _mongo?: Promise<MongoClient> };

export async function db(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  // drop a failed connection so the next request retries instead of reusing the rejection
  g._mongo ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000 }).connect().catch((err) => {
    g._mongo = undefined;
    throw err;
  });
  return (await g._mongo).db(process.env.MONGODB_DB || "syncup");
}

export async function cols() {
  const d = await db();
  return {
    users: d.collection<UserDoc>("users"),
    jobs: d.collection<JobDoc>("BuddyJobs"),
    applications: d.collection<ApplicationDoc>("BuddyApplications"),
    updates: d.collection<UpdateDoc>("BuddyUpdates"),
    states: d.collection<BuddyStateDoc>("BuddyStates"),
    events: d.collection<BuddyEventDoc>("BuddyEvents"),
  };
}
