import type { ReactNode } from "react";
import type { JobView } from "@/lib/jobs";
import ApplyButton from "./ApplyButton";
import { Icon, Logo, type IconName } from "./Icon";

export const ago = (iso: string) => {
  const h = Math.max(1, Math.round((Date.now() - +new Date(iso)) / 3_600_000));
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

/** Demo copy of SyncUp's job details card. `children` sits under the Fast Apply button. */
export default function JobDetails({ job: j, children }: { job: JobView; children?: ReactNode }) {
  const tiles: [string, string, IconName][] = [["Location", j.location, "pin"], ["Type", j.type, "clock"], ["Level", j.level, "star"], ["Experience", j.exp, "job"], ["Salary", j.salary, "bolt"], ["Posted", ago(j.postedAt), "date"]];
  return (
    <section className="pane" aria-label="Job details">
      <div className="ph"><Icon n="job" />Details<span className="end"><Icon n="share" /><Icon n="save" /></span></div>
      <div className="d">
        <div className="dh"><Logo name={j.company} /><div><h1>{j.title}</h1><span className="mut">{j.company}</span></div>
          <span className="elig"><Icon n="info" />Eligibility ({Math.round((j.shared.length / j.skills.length) * 100)}%)</span></div>
        <div className="ro"><span className="blue"><Icon n="spark" /></span>Role Overview<small>QUICK TELEMETRY</small></div>
        <div className="tiles">{tiles.map(([k, v, icon]) => <div key={k}><small>{k}<Icon n={icon} /></small><b>{v}</b></div>)}</div>
        <div className="jd" data-mascot-grip><Icon n="file" />Job Description</div>
        <div className="txt">
          <h2>Job Overview</h2><p>{j.about}</p>
          <h2>Key Responsibilities</h2><ul>{j.duties.map((t) => <li key={t}>{t}</li>)}</ul>
          <h2>Required Skills &amp; Stack</h2><div className="sk">{j.skills.map((s) => <span key={s}>{s}</span>)}</div>
        </div>
        <div className="acts"><ApplyButton key={j.jobId} job={j} />{children}</div>
      </div>
    </section>
  );
}
