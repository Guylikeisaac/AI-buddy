import Link from "next/link";
import { connection } from "next/server";
import { MascotAnchor } from "@/components/buddy/anchor";
import { Icon, Logo } from "@/components/Icon";
import JobDetails, { ago } from "@/components/JobDetails";
import SkipJobs from "@/components/SkipJobs";
import { getCurrentUser } from "@/lib/auth";
import { resetDemoOnRefresh } from "@/lib/demo-reset";
import { recommendedJobs } from "@/lib/jobs";

/** STEP 3. Only the 5 recommended jobs. ?pick=a,b,c is the exact list the mascot promised; ?job= is the one on the right. */
export default async function FiveJobsPage({ searchParams }: { searchParams: Promise<{ job?: string; pick?: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) return <p className="states mut">Please sign in.</p>;
  await resetDemoOnRefresh(user);
  const { job, pick } = await searchParams;
  const jobs = await recommendedJobs(user, String(pick ?? "").split(",").filter(Boolean));
  const j = jobs.find((x) => x.jobId === job) ?? jobs[0];
  if (!j) return <p className="states mut">You&apos;ve applied to every match. Nice work!</p>;
  const list = jobs.map((x) => x.jobId).join(",");
  return (
    <div className="jobs">
      <section className="pane" aria-label="Recommended jobs">
        <div className="lh"><span><Icon n="job" />Role</span><span>Type</span><span>Posted</span></div>
        {jobs.map((x) => (
          <Link key={x.jobId} href={`/jobs?pick=${list}&job=${x.jobId}`} scroll={false} className={`jr ${x === j ? "on" : ""}`} aria-current={x === j || undefined}>
            <Logo name={x.company} /><div><div className="ti cut">{x.title}</div><div className="mut cut">{x.company} · {x.location}</div></div>
            <span><span className={`tag ${x.applied ? "done" : ""}`}>{x.applied ? "Applied" : x.type}</span></span><span>{ago(x.postedAt)} &nbsp;›</span>
          </Link>
        ))}
      </section>
      <JobDetails job={j}><SkipJobs /></JobDetails>
      <MascotAnchor />
    </div>
  );
}
