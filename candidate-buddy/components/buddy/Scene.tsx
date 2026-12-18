"use client";
/**
 * THE BIG BUBBLE, used when the mascot is in the middle of the screen. Two kinds:
 *   update  applied / shortlisted / not selected (wording: sceneCopy() and copyFor() in lib/rules.ts)
 *   promo   what else SyncUp can do (wording: PROMO in lib/rules.ts)
 * It only draws. Buddy.tsx decides when it opens and what the buttons do.
 */
import { useEffect, useRef, type ReactNode, type Ref } from "react";
import type { UpdateWithJobs } from "@/lib/jobs";
import { PROMO, sceneCopy, type UpdateType } from "@/lib/rules";

export type SceneData = { kind: "update"; update: UpdateWithJobs } | { kind: "promo" };

/** The application's status, in the same tag the site uses. */
const TAG: Partial<Record<UpdateType, [string, string]>> = { application_sent: ["Applied", "sent"], shortlisted: ["Shortlisted", "ok"], not_selected: ["Not selected", ""] };

/** Company tile. Swap this for your real company logos. */
const Tile = ({ company }: { company: string }) => (
  <i className="bd-tile" aria-hidden="true">{company === "SyncUp"
    ? <svg viewBox="0 0 100 100"><path d="M46.5 5.5Q50 0 53.5 5.5L97 88Q100 95 93 95.5Q50 84 7 95.5Q0 95 3 88Z" /></svg>
    : company.replace("Demo ", "")[0]}</i>
);

/** One made-up job per PROMO point, drawn like SyncUp's own job list. Hidden from screen readers. */
const EXAMPLES: { company: string; job: string; sub: ReactNode; end: ReactNode }[] = [
  { company: "SyncUp", job: "Software Developer", sub: "SyncUp", end: <i className="bd-tag ok">Shortlisted</i> },
  { company: "Demo Design Co", job: "UI Designer", sub: "Company website ↗", end: <i className="bd-mini"><svg viewBox="0 0 24 24"><path d="M13 2 5 13h6l-1 9 8-11h-6z" /></svg>Fast Apply</i> },
  { company: "Demo Analytics Co", job: "Data Analyst", sub: "Why: needed more SQL", end: <i className="bd-tag">Not selected</i> },
];

/** The mascot's pen stroke from its note up to the job. */
const Arrow = () => <svg className="bd-arrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M27 23C16 25 9 19 10 6M4.500 12 10 5l6 5.500" /></svg>;

export function Scene({ ref, scene, onJobs, onSkip, onClose }: {
  ref: Ref<HTMLDivElement>; scene: SceneData;
  onJobs(): void; // "Show me the jobs"
  onSkip(): void; // "Ignore"
  onClose(): void; // X, "Got it"
}) {
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, []);
  const u = scene.kind === "update" ? scene.update : null;
  const copy = u && sceneCopy(u.type, u.text, u.external, u.jobs.length);
  const [job, company] = u?.detail?.split(/ · (?=[^·]*$)/) ?? []; // "Product Manager · Company"
  const tag = u && TAG[u.type];

  return (
    <div ref={ref} className={`bd-bubble scene ${u ? `upd ${u.type}` : "promo"}`} role="dialog" aria-modal="true" aria-labelledby="bd-scene-title">
      <h2 id="bd-scene-title"><span className="bd-hand">{copy ? copy.hello : PROMO.hello} </span>{!copy && PROMO.title}</h2>
      {copy && <>
        {job && <div className="bd-job"><Tile company={company ?? job} /><div><b>{job}</b>{company}</div>{tag && <i className={`bd-tag ${tag[1]}`}>{tag[0]}</i>}</div>}
        {copy.line && <p>{copy.line}</p>}
        {copy.title && <div className="bd-more"><b>{copy.title}</b>{u!.jobs.length > 1 && <span>{u!.jobs.map((j) => <Tile key={j.jobId} company={j.company} />)}</span>}</div>}
      </>}
      {!u && <>
        <p className="bd-intro">{PROMO.intro}</p>
        <ul>{PROMO.points.map(([t, d], i) => {
          const e = EXAMPLES[i];
          return (
            <li key={t}>
              <div className="bd-job" aria-hidden="true"><Tile company={e.company} /><div><b>{e.job}</b>{e.sub}</div>{e.end}</div>
              <div className="bd-note"><Arrow /><div><span className="bd-hand">{t}</span> {d}</div></div>
            </li>
          );
        })}</ul>
        <p className="bd-end"><b>{PROMO.end}</b><br />{PROMO.next}</p>
      </>}
      <div className="bd-acts">
        {u && u.jobs.length > 0 ? <>
          <button ref={main} type="button" className="bd-cta" onClick={onJobs}>Show me the jobs</button>
          <button type="button" className="bd-cta alt" onClick={onSkip}>Ignore</button>
        </> : u?.type === "shortlisted" && u.cta ? <a className="bd-cta" href={u.cta.href} onClick={onClose}>{u.cta.label}</a>
          : <button ref={main} type="button" className="bd-cta" onClick={onClose}>Got it</button>}
        {!u && <span className="bd-hand">{PROMO.sign}</span>}
      </div>
      <button type="button" className="bd-x" aria-label="Close" onClick={onClose}><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2 2 12" /></svg></button>
    </div>
  );
}
