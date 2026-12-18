"use client";
import { useEffect, useState } from "react";

/** Header bell: in-app notification count for the signed-in candidate (hidden for visitors). */
export default function InboxBell() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const load = () => fetch("/api/me/enquiries", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => setN(j ? j.enquiries.filter((e: { status: string }) => e.status === "pending").length : null)).catch(() => {});
    load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, []);
  return (
    <a href="/inbox" className="bell" title="Profile Enquiries" aria-label={`Profile Enquiries${n ? `, ${n} pending` : ""}`}>
      <svg className="i" viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
      {!!n && <span className="dot">{n}</span>}
    </a>
  );
}
