"use client";
import "./ask-syncup.css";
import { useCallback, useEffect, useState } from "react";

type Enq = {
  enquiryId: string; question: string; field: string | null; fieldLabel: string | null;
  channel: "email" | "whatsapp"; contactMasked: string; status: "pending" | "answered" | "declined";
  createdAt: string; answer: string | null; linkRevoked: boolean;
};

const ago = (iso: string) => {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : new Date(iso).toLocaleDateString();
};

/** Candidate side (authenticated): spec §4 "Profile Enquiries" */
export default function ProfileEnquiries() {
  const [list, setList] = useState<Enq[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/me/enquiries", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setErr(j.error || "Couldn’t load enquiries");
    setErr(null); setList(j.enquiries);
  }, []);

  useEffect(() => {
    load();
    fetch("/api/me/enquiries", { method: "PATCH" }); // mark in-app notifications read
    const t = setInterval(() => document.visibilityState === "visible" && load(), 15_000);
    return () => clearInterval(t);
  }, [load]);

  const pending = list?.filter((e) => e.status === "pending").length ?? 0;

  return (
    <div className="asu-page">
      <h1>Profile Enquiries <span className="asu-pill">{pending} pending</span></h1>
      <p style={{ color: "#9a9aa2", fontSize: 14, marginTop: 6 }}>Questions from people viewing your public profile. Their contact details stay hidden from you, and yours from them.</p>
      {err && <div className="asu-err">{err}</div>}
      {list && list.length === 0 && <div className="asu-empty">No enquiries yet. When a recruiter asks for something that isn’t on your profile, it shows up here.</div>}
      {list?.map((e) => <EnquiryCard key={e.enquiryId} e={e} onChange={load} />)}
    </div>
  );
}

function EnquiryCard({ e, onChange }: { e: Enq; onChange: () => void }) {
  const [text, setText] = useState("");
  const [save, setSave] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const post = async (path: string, body?: object) => {
    setBusy(true); setMsg(null);
    const r = await fetch(`/api/me/enquiries/${e.enquiryId}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, t: j.error || "Something went wrong" }); return null; }
    return j;
  };

  const reply = async () => {
    if (!text.trim()) return setMsg({ ok: false, t: "Write a reply first." });
    const j = await post("reply", { answer: text, saveToProfile: !!e.field && save });
    if (j) {
      setMsg({ ok: true, t: j.delivery === "failed" ? "Saved, but delivery to the recruiter failed. We’ll keep it in the conversation." : "Your response has been submitted successfully!" });
      onChange();
    }
  };
  const decline = async () => { if (await post("decline")) onChange(); };
  const toggleLink = async () => { if (await post("guest-access", { revoked: !e.linkRevoked })) onChange(); };

  return (
    <div className={`asu-enq ${e.status === "pending" ? "asu-new" : ""}`}>
      <div className="asu-enq-top">
        <b style={{ color: "#fff" }}>{e.status === "pending" ? "New Profile Enquiry" : "Profile Enquiry"}</b>
        <span>· {ago(e.createdAt)} · {e.enquiryId}</span>
        <span className={`asu-st ${e.status}`}>{e.status}</span>
      </div>
      <h4>Someone viewing your profile wants to know:</h4>
      <div className="asu-q">“{e.question}”</div>
      <div className="asu-ch">The recruiter wants the response via <b style={{ color: "#ddd" }}>{e.channel === "email" ? "Email" : "WhatsApp"}</b> ({e.contactMasked}).</div>

      {e.status === "pending" ? (
        <>
          <textarea value={text} onChange={(x) => setText(x.target.value)} maxLength={800} placeholder="Type your reply…" aria-label="Your reply" />
          {e.field && (
            <label className="asu-save"><input type="checkbox" checked={save} onChange={(x) => setSave(x.target.checked)} /> Also add this to my profile as <b style={{ color: "#ddd" }}>{e.fieldLabel}</b>, so the bot answers it next time</label>
          )}
          <div className="asu-acts" style={{ marginTop: 12 }}>
            <button className="asu-btn asu-pri" disabled={busy} onClick={reply}>Reply to Enquiry</button>
            <button className="asu-btn" disabled={busy} onClick={decline}>Decline</button>
          </div>
        </>
      ) : e.status === "answered" ? (
        <div className="asu-ans">{e.answer}</div>
      ) : (
        <div className="asu-ans" style={{ color: "#9a9aa2" }}>You declined this enquiry.</div>
      )}

      <div className="asu-acts" style={{ marginTop: 12 }}>
        <button className="asu-btn" disabled={busy} onClick={toggleLink} title="Stops the recruiter's private link from working">
          {e.linkRevoked ? "Restore recruiter’s link" : "Revoke recruiter’s link"}
        </button>
      </div>
      {msg && <div className={msg.ok ? "" : "asu-err"} style={msg.ok ? { color: "#4ade80", fontSize: 13, marginTop: 8 } : undefined}>{msg.t}</div>}
    </div>
  );
}
