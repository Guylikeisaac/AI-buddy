// Creates indexes for the candidate buddy. Run once: npm run indexes
import { MongoClient } from "mongodb";

const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB || "syncup");

await db.collection("BuddyJobs").createIndexes([{ key: { jobId: 1 }, unique: true }, { key: { postedAt: -1 } }]);
await db.collection("BuddyApplications").createIndexes([{ key: { userId: 1, jobId: 1 }, unique: true }, { key: { userId: 1, updatedAt: -1 } }]);
await db.collection("BuddyUpdates").createIndexes([
  { key: { userId: 1, dedupeKey: 1 }, unique: true }, // the same event is never reported twice
  { key: { userId: 1, readAt: 1, announcedAt: 1 } },
  { key: { userId: 1, createdAt: -1 } },
]);
await db.collection("BuddyEvents").createIndex({ event: 1, createdAt: -1 });

console.log("indexes ready");
await client.close();
