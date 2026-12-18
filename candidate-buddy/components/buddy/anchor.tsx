"use client";
/**
 * WHERE THE MASCOT HANGS.
 *
 * Put <MascotAnchor /> as the last child of any card with `position: relative` (and no overflow: hidden).
 * The mascot then hangs by one hand from that card's right edge, and slides down the edge as you scroll.
 * Add data-mascot-grip to the row of the card its hand should hold on to. Without one it holds the top corner.
 * Pages without an anchor get it standing in the bottom-right corner instead.
 */
import { useCallback, useSyncExternalStore } from "react";

let current: HTMLElement | null = null;
const listeners = new Set<() => void>();
const set = (el: HTMLElement | null) => { current = el; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function MascotAnchor() {
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    set(el);
    const card = el.parentElement!;
    const grip = () => {
      const row = card.querySelector("[data-mascot-grip]");
      el.style.top = row ? `${Math.round(row.getBoundingClientRect().top - card.getBoundingClientRect().top)}px` : "";
    };
    grip();
    const ro = new ResizeObserver(grip); // text wraps differently, another job is picked...
    ro.observe(card);
    // when pages swap, the new anchor can arrive before the old one leaves: only clear our own
    return () => { ro.disconnect(); if (current === el) set(null); };
  }, []);
  return <div ref={ref} className="bd-rail" />;
}

export const useAnchor = () => useSyncExternalStore(subscribe, () => current, () => null);
