"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Buddy = dynamic(() => import("./Buddy"), { ssr: false });

/** PUT THIS ONCE IN THE ROOT LAYOUT. Waits until the page has loaded and the browser is idle before downloading the mascot. */
export default function BuddyLoader() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idle = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      if ("requestIdleCallback" in window) idle = requestIdleCallback(() => setReady(true), { timeout: 3000 });
      else timer = setTimeout(() => setReady(true), 1000); // Safari
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    // one slow image or font can delay "load" for a long time: don't wait more than 4s for it
    const cap = setTimeout(() => setReady(true), 4000);
    return () => { window.removeEventListener("load", go); if (idle) cancelIdleCallback(idle); clearTimeout(timer); clearTimeout(cap); };
  }, []);
  return ready ? <Buddy /> : null;
}
