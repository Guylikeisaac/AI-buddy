/**
 * THE DRAWING. One SVG; the `state` prop picks the pose and buddy.css animates it.
 * It knows nothing about jobs, the server or the page, so it can be reused anywhere:
 *   <Mascot state="hover" cheeks runId={0} />
 * Inside an element with class "bd-hang" it holds on with one hand, stretched up to the corner of a card.
 * Everything it does (waving, magnifying glass, z z) happens on its LEFT, because it hangs on the
 * right edge of a card and the speech bubble opens to the left.
 */
import { memo, type CSSProperties, type Ref } from "react";

/**
 * idle          breathing, blinks every 4-6s        notify     arms up, two jumps, blush
 * notified      still, badge on                     applied    arms up, happy eyes, small confetti (1.2s)
 * hover         waves hi                            shortlisted biggest party: confetti and sparkles
 * finding       magnifying glass, looks around      not_selected calm, soft eyes, small wave
 * sleeping      eyes closed, z z                    dismissed  still; the wrapper shrinks it
 */
export type MascotState = "idle" | "notified" | "notify" | "hover" | "applied" | "shortlisted" | "not_selected" | "finding" | "dismissed" | "sleeping";

// Body, eyes and shading are the syncup.in homepage mascot (lime). Arms, cheeks and props are new.
const BODY = "M44 17 Q50 7 56 17 L86 73 Q91 84 79 85 L21 85 Q9 84 14 73 Z";
const INK = "#141414";

/** Pixel-art sprite from rows of characters; "." is empty. */
function Pixels({ rows, x, y, px, colors }: { rows: string[]; x: number; y: number; px: number; colors: Record<string, string> }) {
  return (
    <g shapeRendering="crispEdges">
      {rows.flatMap((row, r) => [...row].map((c, i) => c !== "." && <rect key={`${r}-${i}`} x={x + i * px} y={y + r * px} width={px} height={px} fill={colors[c]} />))}
    </g>
  );
}

const LENS = ["..kkkk.", ".kbbbbk", ".kbwbbk", ".kbbbbk", ".kbbbbk", "..kkkk.", ".kk....", "kk....."];
const ZED = ["zzzz", "..z.", ".z..", "zzzz"];
const STAR = ["..s..", "..s..", "sssss", "..s..", "..s.."];
const CHEEK = [".pp.", "pppp"];
const CONFETTI = ["#c6f36b", "#7cc4ff", "#b6a2ff", "#ffbd59", "#ff8a6b", "#ffffff"];

const Arm = ({ side }: { side: "l" | "r" }) => (
  <g transform={side === "l" ? "translate(100 0) scale(-1 1)" : undefined}>
    <g className={`bd-arm bd-arm-${side}`}>
      <path d="M78 62 Q90 63 94 73" fill="none" stroke="#739040" strokeWidth="8" strokeLinecap="round" />
      <path d="M78 61 Q90 62 94 72" fill="none" stroke="#b4e05c" strokeWidth="6" strokeLinecap="round" />
    </g>
  </g>
);

const Eyes = ({ ry, dy = 0 }: { ry: number; dy?: number }) => (
  <>{[41, 59].map((x) => (
    <g key={x}><ellipse cx={x} cy={57 + dy} rx="4.1" ry={ry} fill={INK} /><circle cx={x + 1.2} cy={57 + dy - ry * 0.4} r="1.2" fill="#fff" opacity=".85" /></g>
  ))}</>
);

export const Mascot = memo(function Mascot({ state, cheeks, runId, lookRef }: { state: MascotState; cheeks: boolean; runId: number; lookRef?: Ref<SVGGElement> }) {
  const party = state === "applied" ? 12 : state === "shortlisted" ? 24 : 0;
  return (
    // a new runId remounts the drawing, which restarts its one-shot animations
    <svg key={runId} className={`bd-svg bd-s-${state} ${cheeks ? "" : "bd-no-cheeks"}`} viewBox="0 0 100 96" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="bd-body" cx="36%" cy="30%" r="78%">
          <stop offset="0" stopColor="#d7f797" /><stop offset=".6" stopColor="#c6f36b" /><stop offset="1" stopColor="#a6cc5a" />
        </radialGradient>
        <radialGradient id="bd-shine"><stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      {/* viewBox starts at 0 0 so CSS transform origins mean the same thing in every browser */}
      <g transform="translate(0 3)">
      {/* the arm it hangs from: outside bd-jump, so the hand never lets go of the corner */}
      <g className="bd-grip" fill="none" strokeLinecap="round">
        <path d="M76 58 Q86 34 76 8" stroke="#739040" strokeWidth="9" /><path d="M75.500 57.400 Q85.500 33.400 75.500 7.400" stroke="#b4e05c" strokeWidth="6.800" />
        {/* the hand, holding on to the edge */}
        <g transform="translate(76 5) rotate(10)" stroke="#739040">
          <rect x="-8" y="-6.500" width="16" height="13" rx="6.200" fill="#b4e05c" strokeWidth="1.300" /><path d="M-3 -6V-1.500M2 -6V-1.500" strokeWidth="1.200" />
        </g>
      </g>
      <g className="bd-jump">
        <g className="bd-breathe">
          <Arm side="l" /><Arm side="r" />
          <path d={BODY} transform="translate(0 4.5)" fill="#738d3e" />
          <path d={BODY} fill="url(#bd-body)" />
          <ellipse cx="37" cy="39" rx="8" ry="13" transform="rotate(28 37 39)" fill="url(#bd-shine)" />
          <g className="bd-mirror"><g className="bd-lens"><Pixels rows={LENS} x={90} y={24} px={4} colors={{ k: "#f2f2f2", b: "#7cc4ff", w: "#ffffff" }} /></g></g>
          <g className="bd-cheeks">
            <Pixels rows={CHEEK} x={25} y={65} px={2.6} colors={{ p: "#ff9db2" }} />
            <Pixels rows={CHEEK} x={64.6} y={65} px={2.6} colors={{ p: "#ff9db2" }} />
          </g>
          <g ref={lookRef} className="bd-look">
            <g className="bd-eyes bd-open"><Eyes ry={7} /></g>
            <g className="bd-eyes bd-soft"><Eyes ry={5} dy={2} /><path d="M35 48 Q40 45 45 47 M65 48 Q60 45 55 47" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" /></g>
            <g className="bd-eyes bd-joy" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round"><path d="M36.6 60 Q41 52.5 45.4 60" /><path d="M54.6 60 Q59 52.5 63.4 60" /></g>
            <path className="bd-eyes bd-shut" d="M36 59h10M54 59h10" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          </g>
        </g>
      </g>
      {state === "sleeping" && <g>
        <g className="bd-z"><Pixels rows={ZED} x={14} y={10} px={3} colors={{ z: "#ffffff" }} /></g>
        <g className="bd-z bd-z2"><Pixels rows={ZED} x={-6} y={-12} px={4} colors={{ z: "#ffffff" }} /></g>
      </g>}
      {party > 0 && Array.from({ length: party }, (_, i) => {
        const a = (i / party) * Math.PI * 2 + (i % 3) * 0.2, d = 46 + (i % 4) * 12;
        return <rect key={i} className="bd-bit" x="47" y="40" width="6" height="6" shapeRendering="crispEdges" fill={CONFETTI[i % CONFETTI.length]}
          style={{ "--x": `${Math.round(Math.cos(a) * d)}px`, "--y": `${Math.round(Math.sin(a) * d - 18)}px`, animationDelay: state === "shortlisted" ? `${(i % 3) * 0.45}s` : "0s" } as CSSProperties} />;
      })}
      {state === "shortlisted" && [[-8, 4], [94, -2], [4, 34], [98, 36]].map(([x, y], i) => (
        <g key={i} className="bd-spark" style={{ animationDelay: `${i * 0.22}s` }}><Pixels rows={STAR} x={x} y={y} px={2.6} colors={{ s: "#ffe27a" }} /></g>
      ))}
      </g>
    </svg>
  );
});
