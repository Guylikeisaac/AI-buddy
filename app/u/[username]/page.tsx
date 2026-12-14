import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AskSyncUp from "@/components/ask-syncup/AskSyncUp";
import InboxBell from "@/components/ask-syncup/InboxBell";
import { findPublicUser, HttpError } from "@/lib/enquiries";

type Props = { params: Promise<{ username: string }> };

async function load(username: string) {
  try {
    return await findPublicUser(username);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await load((await params).username);
  return { title: `${u.name} · SyncUp`, description: `${u.current_designation ?? ""} ${u.current_company ? "at " + u.current_company : ""}`.trim() };
}

const I = ({ d, s }: { d: string; s?: number }) => (
  <svg className="i" viewBox="0 0 24 24" style={s ? { width: s, height: s } : undefined}><path d={d} /></svg>
);

/**
 * Public profile (copy of the live design). In the real app, keep your existing profile page
 * and just render <AskSyncUp username=… candidateName=… /> on it.
 */
export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  const u = await load(username);
  const skills = u.field_visibility?.skills === "hidden" ? [] : (u.skills ?? []);

  return (
    <>
      <nav className="side">
        <div className="logo"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3 22 20H2Z" fill="#fff" /></svg></div>
        <div className="nav">
          <I d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
          <I d="M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
          <I d="M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />
          <I d="M4 5h16v11H8l-4 4z" />
        </div>
      </nav>

      <header className="top">
        <I d="M3 4h18v16H3zM9 4v16M14 10l2 2-2 2" />
        <div className="search"><I d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14M20 20l-3.5-3.5" />Search posts, jobs, candidates…<kbd>⌘ K</kbd></div>
        <div className="top-r">
          <InboxBell />
          <div className="top-avatar" />
        </div>
      </header>

      <main>
        <section>
          <div className="card hero">
            <div className="banner">
              <div className="t"><span className="sel">No one</span><span className="light">knows</span><span className="l2">what they’re doing.</span></div>
              <div className="banner-btns">
                <span className="bbtn"><I d="M4 8h3l2-3h6l2 3h3v11H4zM12 9.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7" />Change Banner</span>
                <span className="bbtn"><I d="M18 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M6 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M18 16.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />Share Profile</span>
              </div>
            </div>
            <div className="avatar">
              <svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#0b0a12" /><path d="M58 92V40c0-8 6-10 6-18" stroke="#1a1a22" strokeWidth="10" fill="none" /><path d="M62 30c8 4 8 14 0 18s-8 14 0 18 8 14 0 18" stroke="#e879f9" strokeWidth="2.6" fill="none" /><path d="M66 30c-8 4-8 14 0 18s8 14 0 18-8 14 0 18" stroke="#facc15" strokeWidth="2.2" fill="none" /></svg>
            </div>
            <div className="who">
              <div className="name">
                {u.name}
                <svg viewBox="0 0 24 24" width="26" height="26"><path fill="#3b82f6" d="m12 1 2.6 2 3.3-.2.9 3.2 2.8 1.8-1.2 3.2 1.2 3.2-2.8 1.8-.9 3.2-3.3-.2L12 23l-2.6-2-3.3.2-.9-3.2-2.8-1.8 1.2-3.2L2.4 9.8l2.8-1.8.9-3.2 3.3.2z" /><path d="m8 12 3 3 5-6" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </div>
              <div className="meta">
                {u.current_designation && <b>{u.current_designation}</b>}
                <span className="sep">•</span>@{u.username}
                {u.location && <><span className="sep">•</span><I s={15} d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5" />{u.location}</>}
              </div>
              <div className="stats"><span><b>9</b>Connections</span><span className="sep">•</span><span><b>2</b>Followers</span></div>
            </div>
          </div>

          <div className="card tabs">
            {["About", "Skills", "Posts", "Experience", "Proof of Work", "Education", "Social"].map((t, i) => (
              <span key={t} className={`tab ${i === 0 ? "on" : ""}`}>{t}</span>
            ))}
          </div>

          <div className="card sec">
            <h3><I d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4 21a8 8 0 0 1 16 0" />About Me</h3>
            <p>I’m onto something and building something great</p>
          </div>

          {skills.length > 0 && (
            <div className="card sec">
              <div className="row"><h3><I d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />Skills</h3><span className="mono">{skills.length} total</span></div>
              <div className="chips">
                {skills.slice(0, 4).map((s) => <span key={s} className="chip">{s}</span>)}
                {skills.length > 4 && <span className="chip">+{skills.length - 4} more</span>}
              </div>
            </div>
          )}
        </section>

        <aside>
          <div className="card ai">
            <div className="ai-h"><span className="ic"><I s={15} d="M12 3v4M12 17v4M3 12h4M17 12h4" /></span>AI Profile Summary</div>
            <ul>
              <li><b>Specialist:</b> Product Manager with experience in Product Discovery, User Research, PRDs, User Stories, Figma, Notion, TypeScript, and REST APIs.</li>
              <li><b>Impact:</b> At SyncUp, reduced onboarding friction from 8-10 steps to 3-4 by implementing resume parsing. At Inditech, launched a healthcare platform connecting patients and doctors.</li>
            </ul>
          </div>
        </aside>
      </main>

      <AskSyncUp username={u.username} candidateName={u.name} />
    </>
  );
}
