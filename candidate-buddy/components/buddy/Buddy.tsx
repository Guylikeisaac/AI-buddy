"use client";
/**
 * THE BRAIN. Decides what the mascot does and when. Start with README.md in this folder.
 *
 * Where it can be:
 *   hanging   by one hand from the right edge of the card holding <MascotAnchor />
 *             (standing in the bottom-right corner of the screen without one)
 *   message   standing on the top left of the big message (the promo: hanging on its right edge), in the centre of the screen over a dimmed page: `scene` is set
 *
 * What it says, most important first (only one shows at a time):
 *   scene     big bubble in the middle     applied, shortlisted, not selected, promo
 *   bubble    small bubble with an X       profile viewed, new job matches
 *   hint      small bubble, no buttons     "psst...", "hii"
 *
 * A tap on it shows the most important unread update, or just gets a wave and "hii". There is no chat.
 *
 * How news arrives:  sync() polls -> `data.fresh` -> react() asks the server what to show -> scene or bubble
 */
import "./buddy.css";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { UpdateWithJobs } from "@/lib/jobs";
import { place, type Placement, type Rect } from "@/lib/place";
import { HINTS, NUDGE_AFTER_MS, SLEEP_AFTER_MS, inMiddle, jobsHref, srLabel, type UpdateType } from "@/lib/rules";
import { useAnchor } from "./anchor";
import { PLAY, PROMO_EVENT, REFRESH, isMobile, track } from "./client";
import { Mascot, type MascotState } from "./Mascot";
import { Scene, type SceneData } from "./Scene";
import { server, type SyncState } from "./server";

interface Point { x: number; y: number }

/** Animations that play once and then fall back to the resting state. */
type Anim = Extract<MascotState, "notify" | "applied" | "shortlisted" | "not_selected" | "finding" | "hover">;

const POLL_MS = 30_000;
const BUBBLE_MS = 14_000; // a small bubble puts itself away after this
const HINT_MS = 2_600;
const HAND_X = 70; // where its hand is, from the left of its box: same as in buddy.css
const GLIDE_MS = 850; // one smooth glide to a message, and back
const ANIM_MS: Record<Anim, number> = { notify: 1500, applied: 1300, shortlisted: 3300, not_selected: 3300, finding: 1500, hover: 1800 };
const ANIM_FOR: Record<UpdateType, Anim> = { shortlisted: "shortlisted", not_selected: "not_selected", application_sent: "applied", profile_viewed: "notify", new_matches: "notify" };

/** Typing in one of these means "don't interrupt". */
const FIELD = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]";
/** Never covered by the mascot's bubbles. Add data-mascot-avoid to anything else that needs protecting. */
const AVOID = "button,input,textarea,select,[role=button],[contenteditable=true],.btn,[data-mascot-avoid]";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Where it hangs (or stands) on screen, whatever animation is running: offsets ignore transforms. */
const homeOf = (el: HTMLElement): Point => {
  const p = el.offsetParent?.getBoundingClientRect();
  return { x: (p?.left ?? 0) + el.offsetLeft, y: (p?.top ?? 0) + el.offsetTop };
};
/** Is this node part of the mascot itself? */
const ours = (n: Node | null) => !!(n instanceof Element ? n : n?.parentElement)?.closest(".bd-ui");
const isTyping = () => { const a = document.activeElement; return !!a?.matches(FIELD) && !ours(a); };

export default function Buddy() {
  const page = usePathname();
  const router = useRouter();
  const anchor = useAnchor();
  const root = useRef<HTMLDivElement>(null);
  const fab = useRef<HTMLButtonElement>(null);
  const bubbleEl = useRef<HTMLDivElement>(null);
  const sceneEl = useRef<HTMLDivElement>(null);
  const look = useRef<SVGGElement>(null);

  const [data, setData] = useState<SyncState | null>(null); // null = signed out or not loaded: draw nothing
  const [anim, setAnim] = useState<Anim | null>(null);
  const [runId, setRunId] = useState(0); // +1 restarts an animation even if it is the same one
  const [scene, setScene] = useState<SceneData | null>(null);
  const [bubble, setBubble] = useState<UpdateWithJobs | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const [asleep, setAsleep] = useState(false);
  const [typing, setTyping] = useState(false);
  const [paused, setPaused] = useState(false); // tab hidden
  const [spot, setSpot] = useState<Placement>({ lift: 0, side: null, tucked: false });
  const [middle, setMiddle] = useState({ x: 0, y: 0 }); // how far the middle is from where it hangs
  const [traveling, setTraveling] = useState(false);
  const [leaving, setLeaving] = useState(false); // on the way to the jobs page
  const [navigating, startNavigation] = useTransition();

  const dismissed = !!data?.dismissedUntil && +new Date(data.dismissedUntil) > Date.now();
  const small = dismissed && !bubble && !scene && anim !== "shortlisted";
  const state: MascotState = leaving ? "finding" : anim ?? (small ? "dismissed" : asleep ? "sleeping" : data?.unread ? "notified" : "idle");
  const ready = data !== null && !data.hidden;

  // latest values, for timers and listeners that outlive one render
  const now = { data, anim, asleep, scene, bubble, state, spot, small, dismissed, anchor };
  const live = useRef(now);
  live.current = now;
  const lastActive = useRef(Date.now());
  const animT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hiT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nudgeT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const working = useRef(false);

  const play = useCallback((a: Anim) => {
    if (reduced()) return;
    clearTimeout(animT.current);
    setAnim(a); setRunId((n) => n + 1);
    animT.current = setTimeout(() => setAnim(null), ANIM_MS[a]);
  }, []);

  const at = useRef<Point>({ x: 0, y: 0 }); // where it rests now, in pixels from home
  const seen = useRef<SceneData | null>(null); // the message it last travelled to
  const arrive = useRef<Anim | null>(null); // what to play when it gets there

  /** Open a big message. The mascot travels to it (see "Going there and back") and plays `a` on arrival. */
  const goMiddle = useCallback((next: SceneData, a: Anim) => {
    setBubble(null); setHint(null); setAsleep(false);
    arrive.current = a;
    if (!reduced()) { clearTimeout(animT.current); setAnim("hover"); }
    setScene(next);
  }, []);

  const markRead = useCallback(async (id: string) => {
    const r = await server.markRead(id);
    if (!r.ok) return null;
    setData((d) => d && { ...d, unread: Math.max(0, d.unread - r.data.updates.length) });
    return r.data.updates;
  }, []);

  /* ===== 1. NEWS ===== */

  const sync = useCallback(async () => {
    if (document.hidden) return;
    const r = await server.sync(Date.now() - lastActive.current < SLEEP_AFTER_MS);
    if (r.ok) setData(r.data);
    else if (r.status === 401) setData(null);
  }, []);

  /** React to what is new, but only when someone is there to see it and isn't busy. Otherwise only the badge changes. */
  const react = useCallback(async () => {
    const s = live.current;
    if (working.current || !s.data || s.data.hidden || document.hidden || s.asleep || isTyping()) return;
    if (s.anim && s.anim !== "hover") return; // runs again when the animation ends
    if (!s.data.fresh) return;
    // an unattended device must not use up the news
    if (Date.now() - lastActive.current > SLEEP_AFTER_MS) return;
    working.current = true;
    try {
      const r = await server.announce(reduced());
      if (!r.ok) return;
      setData((d) => d && { ...d, fresh: false });
      const { update: u, bubble: mayTalk } = r.data;
      if (!u) return;
      const a = ANIM_FOR[u.type];
      track("mascot_shown", a, u.type);
      clearTimeout(nudgeT.current);

      if (mayTalk && inMiddle(u.type)) {
        const before = live.current.scene;
        if (before?.kind === "update") markRead(before.update.id); // it was on screen, so it has been seen
        goMiddle({ kind: "update", update: u }, a);
        return;
      }
      if (s.dismissed && u.type !== "shortlisted") return;
      play(a);
      if (mayTalk && !live.current.scene) { setHint(null); setBubble(u); }
      // ignored? one more try after 30s, then never again
      if (a === "notify") nudgeT.current = setTimeout(() => {
        const n = live.current;
        if (n.data?.unread && !n.bubble && !n.scene && !n.small && !n.anim && !n.asleep && !document.hidden && !isTyping()) play("notify");
      }, NUDGE_AFTER_MS);
    } finally { working.current = false; }
  }, [markRead, play, goMiddle]);

  useEffect(() => { react(); }, [data, asleep, anim, typing, paused, react]);

  const hidden = data?.hidden;
  useEffect(() => {
    sync();
    const onVisible = () => { setPaused(document.hidden); if (!document.hidden) sync(); };
    const onPlay = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d === "sleeping") { lastActive.current = 0; clearTimeout(animT.current); setAnim(null); setHint(null); setAsleep(true); } else play(d as Anim);
    };
    const onPromo = () => {
      const s = live.current;
      if (!s.data || s.data.hidden || s.scene) return;
      track("mascot_shown", "promo");
      goMiddle({ kind: "promo" }, "hover");
    };
    addEventListener(REFRESH, sync); addEventListener(PLAY, onPlay); addEventListener(PROMO_EVENT, onPromo);
    document.addEventListener("visibilitychange", onVisible);
    const t = hidden ? undefined : setInterval(sync, POLL_MS);
    return () => {
      removeEventListener(REFRESH, sync); removeEventListener(PLAY, onPlay); removeEventListener(PROMO_EVENT, onPromo);
      document.removeEventListener("visibilitychange", onVisible); clearInterval(t);
    };
  }, [sync, play, goMiddle, hidden]);

  useEffect(() => { if (ready) track("mascot_shown", live.current.state); }, [ready]);
  useEffect(() => () => { clearTimeout(animT.current); clearTimeout(nudgeT.current); clearTimeout(hiT.current); }, []);

  /* ===== 2. SMALL LIFE: hints, sleep, blink, looking at the cursor ===== */

  // says each hint once per page load, then stays quiet; hovering or tapping brings back the "hii"
  const hintStep = useRef(0);
  const mayHint = ready && !dismissed && !scene && !bubble && !asleep && !typing && !paused;
  useEffect(() => {
    if (!mayHint) { setHint(null); return; }
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      if (hintStep.current >= HINTS.length) return;
      const i = hintStep.current++;
      setHint(i);
      if (i === HINTS.length - 1) play("hover"); // waves with the hii
      t = setTimeout(() => { setHint(null); t = setTimeout(next, 400); }, HINT_MS);
    };
    let gone = false;
    // wait for the handwriting font, so the first words never appear in another one
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-caveat") || "Caveat";
    const late = new Promise((r) => setTimeout(r, 2000)); // ...but a slow font must not keep it silent
    Promise.race([document.fonts?.load(`700 21px ${font}`), late]).catch(() => {}).then(() => { if (!gone) t = setTimeout(next, 900); });
    return () => { gone = true; clearTimeout(t); };
  }, [mayHint, play]);

  useEffect(() => {
    if (!ready) return;
    const wake = () => {
      const away = Date.now() - lastActive.current > SLEEP_AFTER_MS;
      lastActive.current = Date.now();
      if (live.current.asleep) setAsleep(false);
      if (away) sync(); // tells the server someone is here again
    };
    const types = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"] as const;
    types.forEach((t) => addEventListener(t, wake, { passive: true, capture: true }));
    const sleepT = setInterval(() => {
      const s = live.current;
      if (!s.asleep && !s.scene && Date.now() - lastActive.current > SLEEP_AFTER_MS) setAsleep(true);
    }, 1000);

    let blinkT: ReturnType<typeof setTimeout>;
    const blink = () => {
      blinkT = setTimeout(() => {
        if (!document.hidden && !reduced()) {
          root.current?.classList.add("bd-blink");
          setTimeout(() => root.current?.classList.remove("bd-blink"), 130);
        }
        blink();
      }, 4000 + Math.random() * 2000);
    };
    blink();

    // focusout fires before the next field takes focus, so wait a moment before deciding they are done
    let focusT: ReturnType<typeof setTimeout>;
    const onFocus = () => { clearTimeout(focusT); if (isTyping()) setTyping(true); else focusT = setTimeout(() => setTyping(isTyping()), 400); };
    const onMove = (e: PointerEvent) => {
      const r = fab.current?.getBoundingClientRect();
      if (!r || !look.current || live.current.asleep || reduced()) return;
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.6), d = Math.hypot(dx, dy) || 1;
      const k = d < 260 ? Math.min(1, d / 90) : 0; // only notices a cursor that is near
      look.current.style.transform = `translate(${((dx / d) * 4 * k).toFixed(1)}px,${((dy / d) * 3 * k).toFixed(1)}px)`;
    };
    addEventListener("focusin", onFocus); addEventListener("focusout", onFocus);
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      types.forEach((t) => removeEventListener(t, wake, { capture: true }));
      clearInterval(sleepT); clearTimeout(blinkT); clearTimeout(focusT);
      removeEventListener("focusin", onFocus); removeEventListener("focusout", onFocus); removeEventListener("pointermove", onMove);
    };
  }, [ready, sync]);

  /* ===== 3. WHERE IT IS ===== */

  /** Where the mascot belongs right now, in pixels from home. */
  const target = useCallback((): Point => {
    const el = root.current, box = sceneEl.current?.getBoundingClientRect(), s = live.current;
    if (!el || !s.scene) return { x: 0, y: -s.spot.lift };
    if (!box) return at.current; // the message is gone, the next page is loading: wait right here
    const h = homeOf(el);
    // promo on desktop: hangs by its hand on the middle of the message's right edge. Everything else: stands on the message, top left.
    const p = s.scene.kind === "promo" && !isMobile() ? { x: box.right - HAND_X, y: (box.top + box.bottom) / 2 - 50 } : { x: box.left + 10, y: box.top - 86 };
    return { x: Math.round(p.x - h.x), y: Math.round(p.y - h.y) };
  }, []);

  const layout = useCallback(() => {
    const el = root.current, vv = window.visualViewport, s = live.current;
    if (!el) return;
    // not innerWidth/innerHeight: phones report those too big while something hangs off the screen edge
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;

    if (s.scene) {
      const to = target();
      setMiddle((p) => (p.x === to.x && p.y === to.y ? p : to));
      if (s.scene === seen.current) at.current = to; // same message, new size
      return;
    }

    const keyboard = (vv && vv.height < vh - 120) || (isTyping() && matchMedia("(pointer: coarse)").matches);
    let next: Placement = { lift: 0, side: null, tucked: true };
    if (!keyboard) {
      const obstacles: Rect[] = [];
      for (const o of document.querySelectorAll<HTMLElement>(AVOID)) {
        if (ours(o)) continue;
        const r = o.getBoundingClientRect();
        if (r.width && r.height && r.bottom > 0 && r.top < vh) obstacles.push(r);
      }
      const b = isTyping() ? null : bubbleEl.current;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      next = place({
        vw, vh, size: parseFloat(cs.width),
        right: s.anchor ? vw - r.right : parseFloat(cs.right), bottom: s.anchor ? vh - r.bottom : parseFloat(cs.bottom),
        obstacles, bubble: b ? { w: b.offsetWidth, h: b.offsetHeight } : null, current: s.spot.lift, aside: parseFloat(cs.getPropertyValue("--aside")), anchored: !!s.anchor,
      });
    }
    if (seen.current === null) at.current = { x: 0, y: -next.lift };
    setSpot((p) => (p.lift === next.lift && p.side === next.side && p.tucked === next.tucked ? p : next));
  }, [target]);

  useLayoutEffect(() => { layout(); }, [layout, page, anchor, bubble, hint, scene, small, typing, ready]);
  useEffect(() => {
    if (!ready) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { t ??= setTimeout(() => { t = undefined; layout(); }, 80); };
    const mo = new MutationObserver((ms) => { if (ms.some((m) => !ours(m.target))) soon(); });
    mo.observe(document.body, { childList: true, subtree: true });
    document.fonts?.ready.then(soon); // the handwriting font changes the bubble's size
    addEventListener("scroll", soon, { passive: true, capture: true });
    addEventListener("resize", soon);
    visualViewport?.addEventListener("resize", soon); visualViewport?.addEventListener("scroll", soon);
    return () => {
      clearTimeout(t); mo.disconnect();
      removeEventListener("scroll", soon, { capture: true }); removeEventListener("resize", soon);
      visualViewport?.removeEventListener("resize", soon); visualViewport?.removeEventListener("scroll", soon);
    };
  }, [ready, layout]);

  // the big bubble can change height after it opens (font, rotation): keep it centred
  useEffect(() => {
    if (!scene || !sceneEl.current) return;
    const ro = new ResizeObserver(() => layout());
    ro.observe(sceneEl.current);
    return () => ro.disconnect();
  }, [scene, layout]);

  /* Going there and back. React puts the mascot at its new place at once; this plays the journey on top of that. */
  const journey = useRef<Animation | null>(null);
  const travel = useCallback((from: Point, to: Point) => {
    const move = (p: Point) => `translate(${p.x}px, ${p.y}px)`;
    journey.current?.cancel();
    journey.current = root.current!.animate([{ transform: move(from) }, { transform: move(to) }], { duration: GLIDE_MS, easing: "cubic-bezier(.45,.05,.2,1)" });
    if (look.current) look.current.style.transform = `translate(${4 * Math.sign(to.x - from.x)}px, 0)`; // looks where it is going
    return GLIDE_MS;
  }, []);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const to = target(), from = { ...at.current };
    if (journey.current?.playState === "running") { // turned around halfway: start from where it is now
      const r = el.getBoundingClientRect(), h = homeOf(el);
      from.x = r.left - h.x; from.y = r.top - h.y;
    }
    at.current = to; seen.current = scene;
    const a = arrive.current;
    arrive.current = null;
    let ms = 0;
    if (!reduced() && Math.hypot(to.x - from.x, to.y - from.y) > 4) ms = travel(from, to);
    if (a) { clearTimeout(animT.current); if (ms) animT.current = setTimeout(() => play(a), ms); else play(a); }
  }, [scene, travel, target, play]);

  const staged = !!scene;
  useEffect(() => {
    if (staged) {
      setTraveling(true);
      const before = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden"; // the page behind doesn't scroll
      return () => { document.documentElement.style.overflow = before; };
    }
    const t = setTimeout(() => setTraveling(false), GLIDE_MS + 100); // stays above the page until it is back
    return () => clearTimeout(t);
  }, [staged]);

  /* ===== 4. THE SMALL BUBBLE puts itself away; time only counts while it can be read ===== */

  const hovering = useRef(false);
  useEffect(() => {
    if (!bubble) return;
    let shown = 0;
    const t = setInterval(() => {
      if (document.hidden || !live.current.spot.side || hovering.current || bubbleEl.current?.contains(document.activeElement)) return;
      if ((shown += 500) >= BUBBLE_MS) setBubble(null);
    }, 500);
    return () => clearInterval(t);
  }, [bubble]);

  /* ===== 5. WHAT THE BUTTONS DO ===== */

  const focusMascot = () => requestAnimationFrame(() => fab.current?.focus({ preventScroll: true }));

  const closeScene = useCallback(() => {
    const s = live.current.scene;
    setScene(null);
    if (s?.kind === "update") markRead(s.update.id);
    focusMascot();
  }, [markRead]);

  /** Opens the page with exactly the jobs it just promised. It looks around with the magnifying glass on the way. */
  const cameFrom = useRef<DOMRect | null>(null);
  const showJobs = useCallback(() => {
    const s = live.current.scene;
    if (s?.kind !== "update") return;
    track("mascot_cta_clicked", live.current.state, s.update.type);
    markRead(s.update.id);
    cameFrom.current = root.current?.getBoundingClientRect() ?? null;
    setLeaving(true);
    startNavigation(() => router.push(jobsHref(s.update.jobs.map((j) => j.jobId))));
  }, [markRead, router]);

  // the new page is on screen: go and hang on its card
  const wasNavigating = useRef(false);
  useEffect(() => {
    if (navigating) { wasNavigating.current = true; return; }
    if (wasNavigating.current) { wasNavigating.current = false; setLeaving(false); setScene(null); }
  }, [navigating]);
  useLayoutEffect(() => {
    const from = cameFrom.current, el = root.current;
    if (!anchor || !from || !el) return;
    cameFrom.current = null;
    setLeaving(false); setScene(null);
    if (reduced()) return;
    const h = homeOf(el);
    at.current = { x: 0, y: 0 };
    travel({ x: from.left - h.x, y: from.top - h.y }, at.current);
  }, [anchor, travel]);

  /** "Ignore": the jobs were turned down, so show what else SyncUp can do. */
  const skipJobs = useCallback(() => {
    const s = live.current.scene;
    if (s?.kind === "update") markRead(s.update.id);
    track("mascot_shown", "promo");
    goMiddle({ kind: "promo" }, "hover");
  }, [markRead, goMiddle]);

  useEffect(() => {
    if (!scene) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeScene();
      if (e.key !== "Tab") return;
      // keep the keyboard inside the bubble while the page behind is dimmed
      const els = [...(sceneEl.current?.querySelectorAll<HTMLElement>("a,button") ?? [])];
      const i = els.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      els[(i + (e.shiftKey ? -1 : 1) + els.length) % els.length]?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [scene, closeScene]);

  /** Tapped: show the most important unread update, or just say hii. */
  const tap = async () => {
    if (scene) return;
    track("mascot_opened", state, bubble?.type ?? null);
    clearTimeout(nudgeT.current);
    if (bubble) { markRead(bubble.id); setBubble(null); return; } // already reading it
    const u = data?.unread ? (await markRead("next"))?.[0] : null;
    if (u && inMiddle(u.type)) goMiddle({ kind: "update", update: u }, ANIM_FOR[u.type]);
    else if (u) { setHint(null); setBubble(u); play(ANIM_FOR[u.type]); }
    else { hintStep.current = HINTS.length; setHint(HINTS.length - 1); play("hover"); clearTimeout(hiT.current); hiT.current = setTimeout(() => setHint(null), HINT_MS); }
  };
  const dismiss = async () => {
    track("mascot_dismissed", state, bubble?.type ?? null);
    clearTimeout(nudgeT.current);
    if (ours(document.activeElement)) focusMascot();
    setBubble(null); setAnim(null);
    const r = await server.dismiss();
    if (r.ok) setData((d) => d && { ...d, dismissedUntil: r.data.dismissedUntil });
  };

  /* ===== 6. DRAWING ===== */

  if (!data || data.hidden) return null;
  const label = srLabel(data.unread);
  const side = typing ? "none" : spot.side ?? "none";
  const classes = ["bd bd-ui", anchor && "bd-anchored", (scene || traveling) && "bd-travel", (scene ? scene.kind === "promo" && !isMobile() : anchor) && "bd-hang", small && "bd-small", spot.tucked && !scene && "bd-tucked", paused && "bd-paused"];

  const body = (
    <div
      ref={root}
      className={classes.filter(Boolean).join(" ")}
      style={({ transform: scene ? `translate(${middle.x}px, ${middle.y}px)` : `translate(0px, ${-spot.lift}px)` } as CSSProperties)}
      onKeyDown={(e) => { if (e.key === "Escape" && !scene && bubble) dismiss(); }}
    >
      <div className="bd-sr" role="status">{data.unread ? label : ""}</div>

      {bubble && !scene && (
        <div ref={bubbleEl} className={`bd-bubble news ${side}`} role="group" aria-label="Message from SyncUp assistant"
          onPointerEnter={() => { hovering.current = true; }} onPointerLeave={() => { hovering.current = false; }}>
          <p role="status">{bubble.text}</p>
          {bubble.cta && <a className="bd-cta" href={bubble.cta.href} onClick={() => { track("mascot_cta_clicked", state, bubble.type); markRead(bubble.id); setBubble(null); }}>{bubble.cta.label}</a>}
          <button type="button" className="bd-x" aria-label="Dismiss for 24 hours" onClick={dismiss}><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2 2 12" /></svg></button>
        </div>
      )}
      {hint !== null && mayHint && <div key={hint} ref={bubbleEl} className={`bd-bubble ${side}`} aria-hidden="true">{HINTS[hint]}</div>}

      <div className="bd-swing">
      <button ref={fab} type="button" className="bd-fab" aria-label={label}
        onPointerEnter={(e) => {
          if (e.pointerType !== "mouse" || small || anim || scene) return;
          play("hover");
          if (mayHint && hint === null && hintStep.current >= HINTS.length) setHint(HINTS.length - 1);
        }}
        onPointerLeave={() => { if (hintStep.current >= HINTS.length) setHint(null); }}
        onClick={tap}>
        <Mascot state={state} cheeks={data.cheeks} runId={runId} lookRef={look} />
        {data.unread > 0 && !scene && <span className="bd-badge" aria-hidden="true">{data.unread > 9 ? "9+" : data.unread}</span>}
      </button>
      </div>
    </div>
  );

  return (
    <>
      {scene && <div className="bd-dim bd-ui" onClick={closeScene} />}
      {scene && !leaving && (
        <div className="bd-scene bd-ui">
          <Scene key={scene.kind === "update" ? scene.update.id : "promo"} ref={sceneEl} scene={scene} onJobs={showJobs} onSkip={skipJobs} onClose={closeScene} />
        </div>
      )}
      {anchor ? createPortal(body, anchor) : body}
    </>
  );
}
