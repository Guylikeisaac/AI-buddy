/**
 * Finds a spot on the right edge where the mascot (and its bubble) covers nothing it shouldn't.
 * Pure geometry, covered by test/place.test.ts.
 */
export interface Rect { left: number; top: number; right: number; bottom: number }
export interface Placement { lift: number; side: "left" | "above" | null; tucked: boolean }

const PAD = 8;
// keep in step with .bd-bubble in buddy.css
const GAP = 8;
const RAISE = 44;
const STEP = 12;

const hits = (a: Rect, b: Rect) => a.left < b.right + PAD && a.right > b.left - PAD && a.top < b.bottom + PAD && a.bottom > b.top - PAD;

export function place(o: {
  vw: number; vh: number; size: number; right: number; bottom: number;
  obstacles: Rect[]; bubble: { w: number; h: number } | null; current?: number;
  /** how far the bubble overlaps the mascot's box: --aside in buddy.css */
  aside?: number;
  /** hanging on a card: the mascot stays put and only the bubble is placed */
  anchored?: boolean;
}): Placement {
  const clear = (r: Rect) => r.left >= 4 && r.top >= 4 && !o.obstacles.some((x) => hits(r, x));
  const mascot = (lift: number): Rect => {
    const bottom = o.vh - o.bottom - lift, right = o.vw - o.right;
    return { left: right - o.size, right, top: bottom - o.size, bottom };
  };
  const sideAt = (lift: number): Placement["side"] => {
    if (!o.bubble) return null;
    const m = mascot(lift), { w, h } = o.bubble, aside = o.aside ?? -8;
    if (clear({ left: m.left + aside - w, right: m.left + aside, top: m.bottom - RAISE - h, bottom: m.bottom - RAISE })) return "left";
    if (clear({ left: m.right - w, right: m.right, top: m.top - GAP - h, bottom: m.top - GAP })) return "above";
    return null;
  };

  if (o.anchored) return { lift: 0, side: sideAt(0), tucked: false };

  // home first, then stay put if the current spot still works, then climb
  const lifts = [0, ...(o.current ? [o.current] : [])];
  for (let l = STEP; l <= o.vh * 0.6; l += STEP) lifts.push(l);
  const free = lifts.filter((l) => clear(mascot(l)));
  if (!free.length) return { lift: 0, side: null, tucked: true };
  if (o.bubble) {
    for (const lift of free) {
      const side = sideAt(lift);
      if (side) return { lift, side, tucked: false };
    }
  }
  return { lift: free[0], side: null, tucked: false };
}
