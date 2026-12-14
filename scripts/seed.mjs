// Inserts the demo candidate from the screenshot. Run: npm run seed
import { MongoClient } from "mongodb";

const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB || "syncup");

await db.collection("users").updateOne(
  { username: "kushagra-chaudhary-1" },
  {
    $set: {
      username: "kushagra-chaudhary-1",
      name: "Kushagra",
      email: "candidate@example.com", // change to a real inbox to receive enquiry emails
      current_company: "SyncUp",
      current_designation: "Product Manager",
      location: "Bengaluru, Karnataka",
      skills: ["Product Discovery", "User Research", "Competitive Analysis", "PRDs", "User Stories", "Figma", "Notion", "TypeScript", "REST APIs"],
      // left empty on purpose so the bot offers to request them
      total_experience: null,
      education: null,
      notice_period: null,
      expected_ctc: null,
      relocation: null,
      availability: null,
      // candidate controls sharing: CTC is never shown, only requestable
      field_visibility: { expected_ctc: "on_request" },
    },
  },
  { upsert: true },
);

console.log("seeded kushagra-chaudhary-1");
await client.close();
