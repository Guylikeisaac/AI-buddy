"use client";
import "./ask-syncup.css";
import { useEffect, useState } from "react";

type View = {
  enquiryId: string; status: string;
  candidate: { name: string; username?: string };
  recruiter: { channel: string; contactMasked: string };
  messages: { id: string; sender: "recruiter" | "candidate" | "system"; text: string; at: string }[];
  delivery: { channel: string; status: string; event: string; at: string }[];
};

/** Recruiter's secure guest view: only the conversation this token belongs to. */
export default function GuestConversation({ token, initial, error }: { token: string; initial: View | null; error: string | null }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState(error);

  useEffect(() => {
    if (err || v?.status !== "pending") return;
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const r = await fetch(`/api/guest/conversations/${token}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setErr(j.error || "Link unavailable");
      setV(j);
    }, 15_000);
    return () => clearInterval(t);
  }, [token, err, v?.status]);

  if (err || !v) return <div className="asu-page"><h1>Conversation unavailable</h1><div className="asu-empty">{err || "This link doesn’t work."}</div></div>;

  return (
    <div className="asu-page">
      <h1>Your question to {v.candidate.name} <span className={`asu-st ${v.status}`} style={{ marginLeft: 0 }}>{v.status}</span></h1>
      <p style={{ color: "#9a9aa2", fontSize: 13.5, marginTop: 6 }}>
        Enquiry {v.enquiryId} · replies go to {v.recruiter.contactMasked} by {v.recruiter.channel === "email" ? "email" : "WhatsApp"}.
        {v.candidate.username && <> <a href={`/u/${v.candidate.username}`} style={{ color: "#93b4ff" }}>View profile</a></>}
      </p>
      <div className="asu-thread">
        {v.messages.map((m) =>
          m.sender === "recruiter" ? <div key={m.id} className="asu-msg asu-me">{m.text}</div>
          : m.sender === "candidate" ? <div key={m.id} className="asu-msg asu-cand"><span className="asu-who">{v.candidate.name}</span>{m.text}</div>
          : <div key={m.id} className="asu-msg asu-sys">{m.text}</div>,
        )}
        {v.status === "pending" && <div className="asu-msg asu-sys">Waiting for {v.candidate.name} to reply. This page updates on its own.</div>}
      </div>
      {v.delivery.length > 0 && (
        <div className="asu-log">{v.delivery.map((d, i) => <div key={i}>{new Date(d.at).toLocaleString()} · {d.channel} · {d.event.replace("enquiry_", "")} · {d.status}</div>)}</div>
      )}
      <p style={{ color: "#6b6b73", fontSize: 12, marginTop: 24 }}>This private link only shows this conversation. It expires automatically and the candidate can revoke it.</p>
    </div>
  );
}
