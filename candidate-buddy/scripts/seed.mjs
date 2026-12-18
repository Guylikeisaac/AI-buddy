// Adds demo jobs, and the demo candidate if it isn't there yet. Run: npm run seed
import { MongoClient } from "mongodb";
import { DEMO_JOBS } from "../lib/demo-data.ts";

const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB || "syncup");

// $setOnInsert: never overwrite a profile the recruiter bot already uses
await db.collection("users").updateOne(
  { username: "kushagra-chaudhary-1" },
  { $setOnInsert: {
    username: "kushagra-chaudhary-1", name: "Kushagra", email: "candidate@example.com",
    current_company: "SyncUp", current_designation: "Product Manager", location: "Bengaluru, Karnataka",
    skills: ["Product Discovery", "User Research", "Competitive Analysis", "PRDs", "User Stories", "Figma", "Notion", "TypeScript", "REST APIs"],
    total_experience: null, education: null, notice_period: null, expected_ctc: null, relocation: null, availability: null,
    field_visibility: { expected_ctc: "on_request" },
  } },
  { upsert: true },
);

for (const { hoursAgo, ...job } of DEMO_JOBS) {
  if (!job.url) delete job.url;
  await db.collection("BuddyJobs").updateOne({ jobId: job.jobId }, { $set: { ...job, postedAt: new Date(Date.now() - hoursAgo * 3_600_000) } }, { upsert: true });
}
// drop demo jobs that are no longer in the list
await db.collection("BuddyJobs").deleteMany({ jobId: { $regex: "^(demo|su)-", $nin: DEMO_JOBS.map((j) => j.jobId) } });
console.log(`seeded ${DEMO_JOBS.length} demo jobs`);
await client.close();
