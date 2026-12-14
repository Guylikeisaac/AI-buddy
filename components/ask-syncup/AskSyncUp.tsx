"use client";
import "./ask-syncup.css";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Mascot, PALETTES, type MascotHandle, type PaletteName } from "./Mascot";
import { SUGGESTIONS } from "@/lib/questionMap";

type Channel = "email" | "whatsapp";
type FieldResult =
  | { field: string; label: string; state: "answered"; value: string | string[] }
  | { field: string; label: string; state: "missing" };
type AskResponse = { name: string; question: string; matched: boolean; results: FieldResult[] };
type Item =
  | { id: number; kind: "bot" | "me" | "cand" | "sys"; node: ReactNode }
  | { id: number; kind: "acts"; buttons: { label: ReactNode; pri?: boolean; on: () => void }[]; used?: number };
type Pending = { field: string | null; label: string; question: string; channel?: Channel };
type Stored = { enquiryId: string; token: string; username: string; seenStatus: string };

const BUBBLES = (n: string) => [`psst… ask me about ${n}`, "notice period? I can find out", "no sign-up needed, promise", "what do you want to know?"];
const STORE = "asu.guest.enquiries";
const COLOR = "asu.mascot.color";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const readStore = (): Stored[] => { try { return JSON.parse(localStorage.getItem(STORE) || "[]"); } catch { return []; } };
const writeStore = (s: Stored[]) => localStorage.setItem(STORE, JSON.stringify(s.slice(-30)));

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string; code?: string }> {
  try {
    const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, data: j as T } : { ok: false, status: r.status, error: j.error || "Something went wrong", code: j.code };
  } catch {
    return { ok: false, status: 0, error: "You seem to be offline. Try again in a moment." };
  }
}

const Icon = { wa: <svg viewBox="0 0 24 24"><path d="M3 21l1.6-5A8.5 8.5 0 1 1 8 19.4z" /></svg>, mail: <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg> };

export default function AskSyncUp({ username, candidateName, defaultPalette = "lime" }: { username: string; candidateName: string; defaultPalette?: PaletteName }) {
  const m = useRef<MascotHandle>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hpRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [value, setValue] = useState("");
  const [bad, setBad] = useState(false);
  const [palette, setPalette] = useState<PaletteName>(defaultPalette);
  const [bubble, setBubble] = useState(0);
  const [bubbleHidden, setBubbleHidden] = useState(false);
  const greeted = useRef(false);
  const n = candidateName;

  useEffect(() => { const c = localStorage.getItem(COLOR) as PaletteName | null; if (c && c in PALETTES) setPalette(c); }, []);
  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" }); }, [items, typing]);

  // rotating speech bubble while closed
  useEffect(() => {
    if (open) return;
    const t = setInterval(() => { setBubbleHidden(true); setTimeout(() => { setBubble((b) => b + 1); setBubbleHidden(false); }, 400); }, 6000);
    return () => clearInterval(t);
  }, [open]);

  const push = useCallback((it: Omit<Extract<Item, { kind: "bot" | "me" | "cand" | "sys" }>, "id"> | Omit<Extract<Item, { kind: "acts" }>, "id">) => {
    const id = nextId.current++;
    setItems((xs) => [...xs, { ...it, id } as Item]);
    return id;
  }, []);
  const bot = useCallback(async (node: ReactNode, wait = 550) => {
    setTyping(true); await sleep(wait); setTyping(false);
    push({ kind: "bot", node });
  }, [push]);
  const acts = useCallback((buttons: Extract<Item, { kind: "acts" }>["buttons"]) => push({ kind: "acts", buttons }), [push]);
  const markUsed = (id: number, idx: number) => setItems((xs) => xs.map((x) => (x.id === id && x.kind === "acts" ? { ...x, used: idx } : x)));

  /* ---------- replies to earlier enquiries (guest links saved in this browser) ---------- */
  const checkReplies = useCallback(async (announce: boolean) => {
    const mine = readStore().filter((s) => s.username === username);
    for (const s of mine) {
      if (s.seenStatus !== "pending") continue;
      const r = await api<{ status: string; messages: { sender: string; text: string }[] }>(`/api/guest/conversations/${s.token}`);
      if (!r.ok) {
        if (r.status === 404 || r.status === 410) { s.seenStatus = "gone"; writeStore(readStore().map((x) => (x.token === s.token ? s : x))); }
        continue;
      }
      if (r.data.status === "pending") continue;
      s.seenStatus = r.data.status;
      writeStore(readStore().map((x) => (x.token === s.token ? s : x)));
      if (!announce) continue;
      if (r.data.status === "answered") {
        const ans = [...r.data.messages].reverse().find((x) => x.sender === "candidate");
        m.current?.mood("success", 2400); m.current?.hop(2);
        push({ kind: "cand", node: <><span className="asu-who">{n} replied · {s.enquiryId}</span>{ans?.text}</> });
        await bot(<>Also sent to you on your chosen channel. <a href={`/c/${s.token}`} target="_blank" rel="noopener">View conversation</a></>, 200);
      } else {
        m.current?.mood("sad", 2200);
        await bot(<>{n} chose not to share that right now (<code>{s.enquiryId}</code>). Ask me anything else.</>);
      }
    }
  }, [username, n, bot, push]);

  useEffect(() => {
    if (!open) return;
    checkReplies(true);
    const t = setInterval(() => document.visibilityState === "visible" && checkReplies(true), 20_000);
    return () => clearInterval(t);
  }, [open, checkReplies]);

  /* ---------- open / close ---------- */
  const toggle = (to = !open) => {
    setOpen(to);
    if (to) {
      m.current?.mood("wave", 1600); m.current?.hop();
      if (!greeted.current) {
        greeted.current = true;
        (async () => {
          await bot(<>Hey! I’m the SyncUp helper on <b>{n}</b>’s profile.</>, 300);
          await bot(<>Ask me about their work, skills or availability. If something isn’t on the profile, I can ask {n} for you, no sign-up needed.</>, 250);
        })();
      }
      setTimeout(() => inputRef.current?.focus(), 350);
    } else m.current?.setResting("idle");
  };

  /* ---------- Phase 1: ask ---------- */
  const answerNode = (r: Extract<FieldResult, { state: "answered" }>) => {
    const v = r.value;
    if (Array.isArray(v)) return <>{n} lists these skills:<div className="asu-tags">{v.map((s) => <span key={s}>{s}</span>)}</div></>;
    switch (r.field) {
      case "current_company": return <>{n} currently works at <b>{v}</b>.</>;
      case "current_designation": return <>{n} is a <b>{v}</b>.</>;
      case "location": return <>{n} is based in <b>{v}</b>.</>;
      default: return <>{n}’s {r.label}: <b>{v}</b></>;
    }
  };

  const offerRequest = (info: Pending) => {
    const id = acts([
      { label: "Request information", pri: true, on: () => { markUsed(id, 0); startRequest(info); } },
      { label: "Cancel", on: async () => { markUsed(id, 1); m.current?.mood("sad", 1400); await bot("No problem. Ask me anything else.", 200); } },
    ]);
  };

  const ask = async (q: string) => {
    if (busy) return;
    setBusy(true); setPending(null);
    push({ kind: "me", node: q });
    m.current?.mood("thinking");
    const r = await api<AskResponse>(`/api/public/profiles/${encodeURIComponent(username)}/ask`, { method: "POST", body: JSON.stringify({ question: q }) });
    if (!r.ok) { m.current?.mood("sad", 2000); await bot(r.error); setBusy(false); return; }
    const { results, matched } = r.data;
    if (!matched || results.length === 0) {
      m.current?.mood("confused", 2600);
      await bot(<>I couldn’t match that to anything on the profile. I can answer about company, role, experience, skills, education, notice period, CTC and relocation.</>);
      await bot(<>Or I can send your exact question to {n}.</>, 200);
      offerRequest({ field: null, label: "question", question: q });
      setBusy(false); return;
    }
    const found = results.filter((x): x is Extract<FieldResult, { state: "answered" }> => x.state === "answered");
    const missing = results.filter((x) => x.state === "missing");
    for (const f of found) await bot(answerNode(f), 300);
    if (found.length && !missing.length) { m.current?.mood("happy", 1500); m.current?.hop(); }
    if (missing.length) {
      m.current?.mood("confused", 2800);
      await bot(<>The <b>{missing[0].label}</b> isn’t on {n}’s profile. Would you like to request it?</>, 250);
      offerRequest({ field: missing[0].field, label: missing[0].label, question: q });
    }
    setBusy(false);
  };

  /* ---------- Phase 2: request ---------- */
  const startRequest = async (info: Pending) => {
    m.current?.mood("thinking", 900);
    await bot("Where would you like to receive the response?");
    const id = acts([
      { label: <>{Icon.wa}WhatsApp</>, on: () => { markUsed(id, 0); chooseChannel(info, "whatsapp"); } },
      { label: <>{Icon.mail}Email</>, on: () => { markUsed(id, 1); chooseChannel(info, "email"); } },
    ]);
  };
  const chooseChannel = async (info: Pending, channel: Channel) => {
    push({ kind: "me", node: channel === "email" ? "Email" : "WhatsApp" });
    await bot(channel === "email" ? "What’s your email address?" : "What’s your WhatsApp number? Include the country code (+91 is assumed for 10 digits).");
    setPending({ ...info, channel });
    m.current?.setResting("listening");
    inputRef.current?.focus();
  };
  const submitContact = async (raw: string) => {
    const p = pending!;
    setBusy(true);
    m.current?.mood("thinking");
    const r = await api<{ enquiryId: string; conversationUrl: string; contactMasked: string }>(
      `/api/public/profiles/${encodeURIComponent(username)}/enquiries`,
      { method: "POST", body: JSON.stringify({ question: p.question, field: p.field, channel: p.channel, contact: raw, website: hpRef.current?.value || "" }) },
    );
    if (!r.ok) {
      if (r.code === "bad_contact" || r.status === 400) {
        setBad(true); m.current?.mood("confused", 1600);
        await bot(r.error + ". Try again?", 200); setBusy(false); return;
      }
      setPending(null); m.current?.mood(r.code === "duplicate" ? "confused" : "sad", 2200);
      await bot(r.error); setBusy(false); return;
    }
    setValue(""); setPending(null);
    push({ kind: "me", node: r.data.contactMasked });
    const token = r.data.conversationUrl.split("/c/")[1];
    writeStore([...readStore(), { enquiryId: r.data.enquiryId, token, username, seenStatus: "pending" }]);
    m.current?.setResting("idle"); m.current?.mood("success", 2400); m.current?.hop(2);
    await bot(<>Done! I’ve sent your question to {n}. Enquiry ID: <code>{r.data.enquiryId}</code></>);
    await bot(<>You’ll get the answer on {p.channel === "email" ? "email" : "WhatsApp"} at {r.data.contactMasked}. Your private link to this conversation: <a href={`/c/${token}`} target="_blank" rel="noopener">open conversation</a></>, 200);
    setBusy(false);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v || busy) return;
    if (pending?.channel) return void submitContact(v);
    setValue(""); ask(v);
  };

  const pick = (c: PaletteName) => { setPalette(c); localStorage.setItem(COLOR, c); m.current?.hop(); };
  const contactMode = !!pending?.channel;

  return (
    <>
      <div className={`asu-bubble ${open || bubbleHidden ? "asu-hide" : ""}`} aria-hidden="true">{BUBBLES(n)[bubble % 4]}</div>

      <div className={`asu-fab ${open ? "asu-docked" : ""}`}>
        <Mascot ref={m} palette={palette} size={open ? 74 : 92} allowWave={!open} onClick={() => toggle()} label={open ? "Ask SyncUp" : `Ask SyncUp about ${n}`} />
      </div>

      <div className={`asu-chat ${open ? "" : "asu-closed"}`} role="dialog" aria-label="Ask SyncUp" aria-hidden={!open}>
        <div className="asu-head">
          <div>
            <div className="asu-title">Ask SyncUp</div>
            <div className="asu-sub"><i />About {n} · no sign-up needed</div>
            <div className="asu-sws">
              {(Object.keys(PALETTES) as PaletteName[]).map((k) => (
                <button key={k} type="button" aria-label={`${k} mascot`} className={`asu-sw ${palette === k ? "asu-on" : ""}`} style={{ background: PALETTES[k].body }} onClick={() => pick(k)} />
              ))}
            </div>
          </div>
          <button className="asu-x" aria-label="Close" onClick={() => toggle(false)}>
            <svg className="asu-ic" style={{ width: 18, height: 18 }} viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <div className="asu-body" ref={bodyRef} aria-live="polite">
          {items.map((it) =>
            it.kind === "acts" ? (
              <div className="asu-acts" key={it.id}>
                {it.buttons.map((b, i) => (
                  <button key={i} type="button" className={`asu-btn ${b.pri ? "asu-pri" : ""}`} disabled={it.used !== undefined && it.used !== i} style={it.used === i ? { pointerEvents: "none" } : undefined} onClick={b.on}>{b.label}</button>
                ))}
              </div>
            ) : (
              <div key={it.id} className={`asu-msg asu-${it.kind}`}>{it.node}</div>
            ),
          )}
          {typing && <div className="asu-typing"><i /><i /><i /></div>}
        </div>

        {!contactMode && (
          <div className="asu-sugg">{SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}</div>
        )}
        <form className="asu-form" onSubmit={onSubmit} autoComplete="off" noValidate>
          <input ref={hpRef} className="asu-hp" name="website" tabIndex={-1} aria-hidden="true" />
          <input
            ref={inputRef}
            className={bad ? "asu-bad" : ""}
            value={value}
            maxLength={300}
            type={contactMode ? (pending?.channel === "email" ? "email" : "tel") : "text"}
            placeholder={contactMode ? (pending?.channel === "email" ? "you@company.com" : "+91 98765 43210") : "Ask about experience, skills, notice period…"}
            aria-label="Message"
            onChange={(e) => { setValue(e.target.value); setBad(false); }}
            onFocus={() => m.current?.setResting("listening")}
            onBlur={() => !contactMode && m.current?.setResting("idle")}
          />
          <button className="asu-send" aria-label="Send" disabled={busy}>
            <svg className="asu-ic" style={{ width: 18, height: 18 }} viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
        <div className="asu-foot">Answers come from {n}’s profile, not from an AI.</div>
      </div>
    </>
  );
}
