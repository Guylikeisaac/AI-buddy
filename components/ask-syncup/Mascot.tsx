"use client";
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from "react";

export type MascotMood = "idle" | "wave" | "listening" | "thinking" | "happy" | "confused" | "success" | "sad";

export const PALETTES = {
  lime:   { body: "#D6EC7C", hi: "#F1FAC2", rim: "#8FA845", limb: "#C9E06A", cheek: "#F4A3A3" },
  peach:  { body: "#FFC59A", hi: "#FFE6D2", rim: "#C98656", limb: "#FFB27E", cheek: "#F28C8C" },
  lilac:  { body: "#CDBBFF", hi: "#EFE8FF", rim: "#8D77CF", limb: "#BCA6FA", cheek: "#F4A3C8" },
  sky:    { body: "#A8DAFF", hi: "#E0F3FF", rim: "#5E9ACB", limb: "#94CDF8", cheek: "#F4A3A3" },
  coral:  { body: "#FF9E94", hi: "#FFD8D3", rim: "#C4635A", limb: "#FF8D82", cheek: "#E0606A" },
  butter: { body: "#FFE48F", hi: "#FFF5D1", rim: "#C9A84A", limb: "#F6D772", cheek: "#F4A3A3" },
} as const;
export type PaletteName = keyof typeof PALETTES;

export interface MascotHandle {
  /** show a mood; reverts to the resting mood after ms (if given) */
  mood(m: MascotMood, ms?: number): void;
  hop(times?: 1 | 2): void;
  setResting(m: MascotMood): void;
}

interface Props {
  palette: PaletteName;
  size?: number;
  /** let the mascot fidget (look around, hop, wave) when nothing is happening */
  fidget?: boolean;
  allowWave?: boolean;
  className?: string;
  onClick?: () => void;
  label?: string;
}

/**
 * Ask SyncUp mascot: rounded triangle, blinking eyes that follow the cursor,
 * scribbled arms that "boil" like hand-drawn frames, and mood poses.
 * All motion is CSS + one rAF loop writing attributes directly (no React re-render per frame).
 */
export const Mascot = forwardRef<MascotHandle, Props>(function Mascot(
  { palette, size = 92, fidget = true, allowWave = true, className = "", onClick, label = "Ask SyncUp" },
  ref,
) {
  const uid = useId().replace(/[:«»]/g, "");
  const root = useRef<HTMLDivElement>(null);
  const eyesWrap = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const turb = useRef<SVGFETurbulenceElement>(null);
  const act = useRef<HTMLDivElement>(null);
  const [mood, setMood] = useState<MascotMood>("idle");
  const [hop, setHop] = useState<0 | 1 | 2>(0);
  const resting = useRef<MascotMood>("idle");
  const moodRef = useRef<MascotMood>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lookOverride = useRef<[number, number] | null>(null);
  const lastMove = useRef(Date.now());

  moodRef.current = mood;

  useImperativeHandle(ref, () => ({
    mood(m, ms) {
      clearTimeout(timer.current);
      setMood(m);
      if (ms) timer.current = setTimeout(() => setMood(resting.current), ms);
    },
    hop(times = 1) {
      setHop(0);
      requestAnimationFrame(() => setHop(times));
      setTimeout(() => setHop(0), times > 1 ? 1300 : 800);
    },
    setResting(m) {
      resting.current = m;
      if (!timer.current || ["idle", "listening"].includes(moodRef.current)) setMood(m);
    },
  }), []);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    const onMove = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; lastMove.current = Date.now(); };
    addEventListener("pointermove", onMove);

    // blink, sometimes twice
    const blink = () => {
      eyesWrap.current?.classList.add("asu-blink");
      setTimeout(() => eyesWrap.current?.classList.remove("asu-blink"), 130);
    };
    let blinkT: ReturnType<typeof setTimeout>;
    const blinkLoop = () => {
      blinkT = setTimeout(() => { blink(); if (Math.random() < 0.25) setTimeout(blink, 230); if (alive) blinkLoop(); }, 1600 + Math.random() * 3400);
    };
    blinkLoop();

    // hand-drawn boil: new noise seed ~8fps
    let seed = 1;
    const boil = reduce ? null : setInterval(() => turb.current?.setAttribute("seed", String((seed = (seed % 6) + 1))), 130);

    // eyes follow cursor
    let raf = 0;
    const loop = () => {
      const el = root.current, g = eyes.current;
      if (el && g) {
        let x: number, y: number;
        if (lookOverride.current) [x, y] = lookOverride.current;
        else if (moodRef.current === "thinking") { x = 2.6; y = -2.4; }
        else {
          const r = el.getBoundingClientRect();
          const dx = mouse.x - (r.left + r.width / 2), dy = mouse.y - (r.top + r.height * 0.6);
          const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 220);
          x = (dx / d) * 3.4 * k; y = (dy / d) * 2.8 * k;
        }
        g.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      }
      raf = requestAnimationFrame(loop);
    };
    loop();

    // idle fidgets
    const fidgetT = setInterval(() => {
      if (!fidget || moodRef.current !== "idle" || Date.now() - lastMove.current < 2500) return;
      const r = Math.random();
      if (r < 0.35) {
        lookOverride.current = [-3.4, 0];
        setTimeout(() => (lookOverride.current = [3.4, -0.5]), 650);
        setTimeout(() => (lookOverride.current = null), 1400);
      } else if (r < 0.6) { setHop(0); requestAnimationFrame(() => setHop(1)); setTimeout(() => setHop(0), 800); }
      else if (r < 0.8 && allowWave) { setMood("wave"); setTimeout(() => setMood((m) => (m === "wave" ? resting.current : m)), 1500); }
      else { lookOverride.current = [0, -2.6]; blink(); setTimeout(() => (lookOverride.current = null), 900); }
    }, 4200);

    // lean on scroll
    let scrollT: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      if (!act.current) return;
      act.current.style.transform = "rotate(-8deg) scale(.97,1.03)";
      clearTimeout(scrollT);
      scrollT = setTimeout(() => act.current && (act.current.style.transform = ""), 220);
    };
    addEventListener("scroll", onScroll, { passive: true });

    return () => {
      alive = false;
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
      clearTimeout(blinkT); clearInterval(fidgetT); if (boil) clearInterval(boil);
      cancelAnimationFrame(raf); clearTimeout(timer.current);
    };
  }, [fidget, allowWave]);

  const p = PALETTES[palette];
  const style = {
    width: size, height: size,
    "--m-body": p.body, "--m-hi": p.hi, "--m-rim": p.rim, "--m-limb": p.limb, "--m-cheek": p.cheek,
  } as React.CSSProperties;
  const f = (n: string) => `url(#${n}-${uid})`;

  return (
    <div
      ref={root}
      className={`asu-mascot asu-s-${mood} ${hop === 1 ? "asu-s-hop" : hop === 2 ? "asu-s-hop2" : ""} ${className}`}
      style={style}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? label : undefined}
      onClick={onClick}
      onKeyDown={(e) => { if (onClick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onClick(); } }}
    >
      <div className="asu-m-shadow" />
      <div className="asu-m-float">
        <div className="asu-m-act" ref={act}>
          <svg className="asu-m-svg" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id={`body-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: "var(--m-hi)" }} />
                <stop offset=".55" style={{ stopColor: "var(--m-body)" }} />
                <stop offset="1" style={{ stopColor: "var(--m-body)" }} />
              </linearGradient>
              <radialGradient id={`shine-${uid}`} cx=".5" cy=".5" r=".5">
                <stop offset="0" stopColor="#fff" stopOpacity=".75" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              <filter id={`boil-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.06" numOctaves={2} seed="1" />
                <feDisplacementMap in="SourceGraphic" scale="2.6" />
              </filter>
              <g id={`arm-${uid}`}>
                <path className="asu-limb" d="M99 87c5 1.5 9 4.5 11.5 9.5 1 2 1.6 3.4 2 5" />
                <path className="asu-limb" d="M113.8 101.4c-3.6-.6-6 2.4-4.6 5.4 1.3 2.8 5.6 2.6 6.6-.4.8-2.4-.8-4.8-3.2-5.1-1.6-.2-2.6.6-3 1.4" />
                <path className="asu-limb" style={{ strokeWidth: 2.6 }} d="M116.4 103.2l3 -1.4M116.6 106l2.8 1.2M114.2 108.6l.8 2.6" />
              </g>
            </defs>

            <g filter={f("boil")}>
              <g className="asu-scrib asu-sc-lines" style={{ stroke: "var(--m-limb)" }}>
                <path d="M8 40c-3-2-5-5-6-8M14 30c-1-3-1-6 0-9M112 40c3-2 5-5 6-8M106 30c1-3 1-6 0-9" />
              </g>
            </g>

            <g className="asu-m-breathe">
              <path d="M60 15c6 0 9.5 5 13 11.5l34.5 63.5c5 9.5-.5 22-12 22H24.5c-11.5 0-17-12.5-12-22L47 26.5C50.5 20 54 15 60 15z" style={{ fill: "var(--m-rim)" }} />
              <path d="M60 9c6 0 9.5 5 13 11.5l34.5 63.5c5 9.5-.5 20-12 20H24.5c-11.5 0-17-10.5-12-20L47 20.5C50.5 14 54 9 60 9z" fill={f("body")} />
              <ellipse cx="43" cy="44" rx="15" ry="20" fill={f("shine")} transform="rotate(28 43 44)" />
              <ellipse className="asu-cheek" cx="38" cy="83" rx="5" ry="2.8" style={{ fill: "var(--m-cheek)" }} />
              <ellipse className="asu-cheek" cx="82" cy="83" rx="5" ry="2.8" style={{ fill: "var(--m-cheek)" }} />
              <g filter={f("boil")} fill="none" stroke="#141414" strokeLinecap="round">
                <path className="asu-mouth asu-smile" d="M54.5 84c3 4 8 4 11 0" strokeWidth="2.2" />
                <path className="asu-mouth asu-squig" d="M53.5 86c2-2 4-2 5.5 0s3.5 2 5.5 0 3.5-2 5 0" strokeWidth="2" />
                <path className="asu-mouth asu-frown" d="M55 87c3-3 7-3 10 0" strokeWidth="2.2" />
              </g>
              <g ref={eyesWrap}>
                <g ref={eyes} className="asu-eyes">
                  <g className="asu-eye"><ellipse cx="49" cy="68" rx="5.8" ry="8.6" fill="#0d0d0d" /><circle cx="50.8" cy="64" r="1.7" fill="#fff" /></g>
                  <g className="asu-eye"><ellipse cx="71" cy="68" rx="5.8" ry="8.6" fill="#0d0d0d" /><circle cx="72.8" cy="64" r="1.7" fill="#fff" /></g>
                </g>
              </g>
            </g>

            <g filter={f("boil")}>
              <g className="asu-arm asu-arm-r"><use href={`#arm-${uid}`} /></g>
              <g className="asu-arm asu-arm-l"><g transform="translate(120 0) scale(-1 1)"><use href={`#arm-${uid}`} /></g></g>
              <g className="asu-scrib asu-sc-q"><path d="M96 14c1-6 9-7 10-1 .6 4-5 5-5 10M101 29.5v.3" /></g>
              <g className="asu-scrib asu-sc-dots"><path d="M88 6h.3" /><path d="M96 2h.3" /><path d="M104 -1h.3" /></g>
              <g className="asu-scrib asu-sc-check" style={{ stroke: "var(--m-limb)", strokeWidth: 2.8 }}>
                <path d="M92 16l6 6 12-14" /><path d="M14 18c-3-1-5-3-5-6M10 26c-3 0-5 0-7-2" />
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
});

/** Tiny static mascot used as the bot's avatar beside chat messages (no animation loop). */
export function MascotMini({ palette, size = 22 }: { palette: PaletteName; size?: number }) {
  const p = PALETTES[palette];
  return (
    <svg className="asu-mini" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <path d="M60 15c6 0 9.5 5 13 11.5l34.5 63.5c5 9.5-.5 22-12 22H24.5c-11.5 0-17-12.5-12-22L47 26.5C50.5 20 54 15 60 15z" fill={p.rim} />
      <path d="M60 9c6 0 9.5 5 13 11.5l34.5 63.5c5 9.5-.5 20-12 20H24.5c-11.5 0-17-10.5-12-20L47 20.5C50.5 14 54 9 60 9z" fill={p.body} />
      <ellipse cx="38" cy="83" rx="5" ry="2.8" fill={p.cheek} />
      <ellipse cx="82" cy="83" rx="5" ry="2.8" fill={p.cheek} />
      <ellipse cx="49" cy="68" rx="5.8" ry="8.6" fill="#0d0d0d" />
      <ellipse cx="71" cy="68" rx="5.8" ry="8.6" fill="#0d0d0d" />
      <path d="M54.5 84c3 4 8 4 11 0" fill="none" stroke="#141414" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
