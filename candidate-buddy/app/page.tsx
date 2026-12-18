import { connection } from "next/server";
import { MascotAnchor } from "@/components/buddy/anchor";
import JobDetails from "@/components/JobDetails";
import { getCurrentUser } from "@/lib/auth";
import { resetDemoOnRefresh } from "@/lib/demo-reset";
import { oneJob } from "@/lib/jobs";

/** STEP 1. One job in the middle of a black page, with the mascot hanging on the card's right edge. ?job= picks the job. */
export default async function JobPage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) return <p className="states mut">Please sign in.</p>;
  await resetDemoOnRefresh(user);
  const job = await oneJob(user, (await searchParams).job);
  if (!job) return <p className="states mut">No open jobs. Run npm run seed to add the demo ones.</p>;
  return (
    <div className="landing">
      <JobDetails job={job} />
      <MascotAnchor />
    </div>
  );
}
