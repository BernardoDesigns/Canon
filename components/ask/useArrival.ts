"use client";
/**
 * Where the focus goes when an answer arrives, for both Ask pages. It goes to the
 * result, unless the reader has moved on.
 */
import { useEffect, useRef } from "react";

/** How far the reader may scroll by hand, in px, before they count as having moved on. */
const MOVED_ON_PX = 40;
const SCROLL_KEYS = new Set(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "]);

export function useArrival() {
  /** What had the focus when the question was sent, until its answer comes. */
  const from = useRef<Element | null | undefined>(undefined);
  const stop = useRef<AbortController | null>(null);
  const scrolled = useRef({ from: 0, byHand: false });
  useEffect(() => () => stop.current?.abort(), []);

  return {
    /** Call when a question is sent. */
    sent() {
      from.current = document.activeElement;
      stop.current?.abort();
      const { signal } = (stop.current = new AbortController());
      scrolled.current = { from: window.scrollY, byHand: false };
      // A scroll the page makes itself, such as a height change, is none of these.
      const byHand = () => (scrolled.current.byHand = true);
      window.addEventListener("wheel", byHand, { passive: true, signal });
      window.addEventListener("touchmove", byHand, { passive: true, signal });
      window.addEventListener("keydown", (e) => SCROLL_KEYS.has(e.key) && byHand(), { signal });
      // A press on the page's own scrollbar lands on the root element.
      window.addEventListener("pointerdown", (e) => e.target === document.documentElement && byHand(), { signal });
    },

    /** Call when what came back has no result to go to, so nothing waits for one. */
    settle() {
      from.current = undefined;
      stop.current?.abort();
    },

    /** Call with the result once it is on the page. True when the focus went to it. */
    arrive(result: HTMLElement): boolean {
      const origin = from.current;
      from.current = undefined;
      stop.current?.abort();
      if (origin === undefined) return false;
      const { from: top, byHand } = scrolled.current;
      if (byHand && Math.abs(window.scrollY - top) > MOVED_ON_PX) return false;
      // A click that didn't focus the question leaves the body, and a question disabled by
      // the wait hands the focus to the list around it.
      const focused = document.activeElement;
      const stayed = focused === origin || focused === document.body || (origin && focused?.contains(origin));
      if (!stayed) return false;
      // Focus alone shows the end of an answer taller than the screen. Its start goes below the header.
      result.focus({ preventScroll: true });
      const { top: y, bottom } = result.getBoundingClientRect();
      const belowHeader = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart) || 0;
      const fits = y >= belowHeader && bottom <= window.innerHeight;
      const startsHigh = y >= belowHeader && y < window.innerHeight / 2;
      if (!fits && !startsHigh) result.scrollIntoView({ block: "start" });
      return true;
    },
  };
}
