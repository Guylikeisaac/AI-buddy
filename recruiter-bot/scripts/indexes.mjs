// Creates indexes for the Ask SyncUp collections. Run once: npm run indexes
import { MongoClient } from "mongodb";

const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB || "syncup");

await db.collection("users").createIndex({ username: 1 }, { unique: true });
await db.collection("ProfileEnquiries").createIndexes([
  { key: { enquiryId: 1 }, unique: true },
  { key: { candidateId: 1, createdAt: -1 } },
  { key: { candidateId: 1, contact: 1, status: 1, field: 1 } },
  { key: { sessionId: 1 } },
]);
await db.collection("ChatSessions").createIndexes([
  { key: { sessionId: 1 }, unique: true },
  { key: { "guestTokens.hash": 1 } },
  { key: { enquiryId: 1 } },
]);
await db.collection("ChatMessages").createIndex({ sessionId: 1, createdAt: 1 });
await db.collection("EnquiryResponses").createIndex({ enquiryId: 1 });
await db.collection("NotificationLogs").createIndexes([
  { key: { sessionId: 1, createdAt: 1 } },
  { key: { enquiryId: 1 } },
  { key: { recipient: 1, channel: 1, to: 1, read: 1 } },
]);
await db.collection("RateLimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

console.log("indexes ready");
await client.close();
