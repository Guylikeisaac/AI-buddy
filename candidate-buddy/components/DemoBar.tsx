"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { APPLIED, mascot } from "./buddy/client";
import { server } from "./buddy/server";

const EVENTS = [["not_selected", "Reject me"], ["shortlisted", "Shortlist me"], ["profile_viewed", "Recruiter viewed me"], ["new_matches", "New job matches"]] as const;

/** DEVELOPMENT ONLY, shown on /playground and nowhere else. Makes things happen right away, and lifts the bubble limits so the result always shows. */
export default function DemoBar() {
  const [after, setAfter] = useState("");
  const [hidden, setHidden] = useState(false);
  const [err, setErr] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { server.sync(false).then((r) => { if (r.ok) setHidden(r.data.hidden); }); }, []);

  const run = async (action: string) => {
    if (action !== "reset") { await server.simulate("demo_ready"); setHidden(false); }
    const r = await server.simulate(action);
    setErr(r.ok ? "" : r.error);
    if (r.ok && action === "reset") { sessionStorage.clear(); location.href = "/"; } else mascot.refresh();
  };
  useEffect(() => {
    if (!after) return;
    const on = () => { clearTimeout(timer.current); timer.current = setTimeout(() => run(after), 3000); };
    addEventListener(APPLIED, on);
    return () => { removeEventListener(APPLIED, on); clearTimeout(timer.current); };
  }, [after]);

  return (
    <div className="demo" role="region" aria-label="Demo controls">
      <b>Mascot demo</b>
      <button type="button" onClick={() => mascot.play("hover")}>Wave</button>
      {/* short delay: the click itself counts as activity and would wake it straight away */}
      <button type="button" onClick={() => setTimeout(() => mascot.play("sleeping"), 100)}>Sleep</button>
      {EVENTS.map(([a, l]) => <button key={a} type="button" onClick={() => run(a)}>{l}</button>)}
      <button type="button" onClick={() => mascot.promo()}>Ignore the jobs</button>
      <label>When I apply:
        <select value={after} onChange={(e) => setAfter(e.target.value)}><option value="">show 5 more jobs</option><option value="not_selected">reject me instantly</option><option value="shortlisted">shortlist me instantly</option></select>
      </label>
      <label><input type="checkbox" checked={hidden} onChange={async (e) => { const h = e.target.checked; setHidden(h); await mascot.setHidden(h); }} />Hide mascot</label>
      <button type="button" onClick={() => run("reset")}>Reset</button>
      <Link href="/" style={{ textDecoration: "underline" }}>Back to the job</Link>
      {err && <span role="alert">{err}</span>}
    </div>
  );
}
