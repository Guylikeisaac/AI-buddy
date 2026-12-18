"use client";
import { useState } from "react";
import type { JobView } from "@/lib/jobs";
import { applyTo } from "./buddy/client";
import { Icon } from "./Icon";

/** The only thing an Apply button needs for the mascot is applyTo(job). It does the rest. */
export default function ApplyButton({ job }: { job: JobView }) {
  const [s, setS] = useState<"" | "busy" | "sent" | "error">("");
  const done = s === "sent" || job.applied;
  const go = async () => { setS("busy"); setS((await applyTo(job)).ok ? "sent" : "error"); };
  return (
    <button type="button" className="fast" disabled={done || s === "busy"} onClick={go}>
      {!done && <Icon n="bolt" />}{done ? "Applied" : s === "busy" ? "Applying…" : s === "error" ? "Try again" : job.external ? "Apply on company site" : "Fast Apply"}
    </button>
  );
}
