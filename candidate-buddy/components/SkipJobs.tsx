"use client";
import { mascot } from "./buddy/client";

/** Turning down the 5 jobs: the mascot comes to the middle and shows what else SyncUp can do. Only ever on a click. */
export default function SkipJobs() {
  return <button type="button" className="skip" onClick={() => mascot.promo()}>Ignore these jobs</button>;
}
