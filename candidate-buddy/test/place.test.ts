import assert from "node:assert/strict";
import { test } from "node:test";
import { place, type Rect } from "../lib/place.ts";

const phone = { vw: 360, vh: 640, size: 56, right: 12, bottom: 76 };
const bubble = { w: 230, h: 100 };
const btn = (top: number, left = 16, w = 328, h = 44): Rect => ({ left, right: left + w, top, bottom: top + h });

test("stays home when nothing is in the way", () => {
  assert.deepEqual(place({ ...phone, obstacles: [], bubble: null }), { lift: 0, side: null, tucked: false });
  assert.equal(place({ ...phone, obstacles: [], bubble }).side, "left");
});

test("climbs over a full-width Apply button", () => {
  const p = place({ ...phone, obstacles: [btn(520)], bubble: null });
  assert.ok(p.lift > 0 && !p.tucked);
  assert.ok(640 - 76 - p.lift <= 520, "mascot bottom is above the button");
});

test("hides the bubble rather than cover a button, and tucks away if nothing fits", () => {
  const every = (gap: number) => Array.from({ length: 12 }, (_, i) => btn(i * gap));
  const some = place({ ...phone, obstacles: every(125), bubble });
  assert.deepEqual([some.side, some.tucked], [null, false]);
  assert.equal(place({ ...phone, obstacles: every(60), bubble }).tucked, true);
});

test("never overlaps, at any scroll position, at 360px", () => {
  for (let s = 0; s < 200; s++) {
    const obstacles = Array.from({ length: 8 }, (_, i) => btn(i * 170 - s, 16, 100 + ((i * 53) % 228)));
    const p = place({ ...phone, obstacles, bubble });
    if (p.tucked) continue;
    const b = 640 - 76 - p.lift;
    const rects: Rect[] = [{ left: 292, right: 348, top: b - 56, bottom: b }];
    if (p.side === "left") rects.push({ left: 54, right: 284, top: b - 144, bottom: b - 44 });
    if (p.side === "above") rects.push({ left: 118, right: 348, top: b - 164, bottom: b - 64 });
    for (const r of rects) for (const o of obstacles)
      assert.ok(!(r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top), `overlap at scroll ${s}`);
  }
});

test("hanging on a card it never moves, and hides a bubble that would cover a button", () => {
  assert.deepEqual(place({ ...phone, obstacles: [btn(430)], bubble, anchored: true }), { lift: 0, side: null, tucked: false });
  assert.equal(place({ ...phone, obstacles: [], bubble, anchored: true }).side, "left");
});
