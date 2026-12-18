"use client";
import { mascot } from "./buddy/client";
import "./buddy/buddy.css";
import { Mascot, type MascotState } from "./buddy/Mascot";

const PLAYS = [["notify", "New notification"], ["applied", "Application sent"], ["shortlisted", "Shortlisted"], ["not_selected", "Not selected"], ["finding", "Finding matches"], ["hover", "Wave"], ["sleeping", "Sleep"]];
const STATES: MascotState[] = ["idle", "notify", "hover", "applied", "shortlisted", "not_selected", "finding", "dismissed", "sleeping"];

export default function Playground() {
  return (
    <div className="states">
      <h1>All 9 states</h1>
      <div className="grid">{STATES.map((s) => (
        <div key={s} style={{ width: 110, textAlign: "center" }}><div style={{ width: s === "dismissed" ? 40 : 100, height: 100, margin: "0 auto", display: "flex", alignItems: "flex-end" }}><Mascot state={s} cheeks runId={0} /></div><p className="mut" style={{ marginTop: 10 }}>{s}</p></div>
      ))}</div>
      <h2 style={{ marginTop: 40, fontSize: 16 }}>Play on the mascot in the corner</h2>
      <div className="grid" style={{ gap: 8, marginTop: 14 }}>{PLAYS.map(([a, l]) => <button key={a} type="button" className="sk-b" onClick={() => setTimeout(() => mascot.play(a), 50)}>{l}</button>)}</div>
    </div>
  );
}
