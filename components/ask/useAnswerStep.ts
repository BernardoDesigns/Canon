"use client";
/**
 * The Ask page's two steps (docs/specs/ask-two-steps.md): the question, then its answer on its own. An answer opens by
 * itself, with an entry in the browser's history, so that the browser's Back button goes to the question and not out of
 * Ask. The answer is only put away: opening it again asks nothing.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { AskKeep } from "./askKeep.ts";

/** Marks the history entry an answer opened with. */
const ENTRY = "canonAnswer";
const onAnswer = () => Boolean((history.state as Record<string, unknown> | null)?.[ENTRY]);

/** `ready` is whether there is an answer that can be shown. */
export function useAnswerStep(keep: AskKeep, ready: boolean) {
  const putAway = useSyncExternalStore(keep.subscribe, () => keep.putAway, () => false);
  const open = ready && !putAway;
  const latest = useRef(ready);
  latest.current = ready;
  /** Back was pressed and hasn't happened yet, so a second press doesn't go back twice. */
  const leaving = useRef(false);

  /** The history entry the page is on, as it was made. */
  const entry = useRef<unknown>(null);

  useEffect(() => {
    const page = location.pathname;
    // Next gives every entry a state and Storybook gives none. With one on each, none means a link within the page.
    if (history.state === null) history.replaceState({}, "");
    entry.current = history.state;
    const moved = () => {
      // Going to another page is not a step of this one.
      if (location.pathname !== page) return;
      // "Skip to main content" makes an entry with no state. It is still the same step, so it gets that step's state,
      // the router's part of it too.
      if (history.state === null) history.replaceState(entry.current, "");
      // "Skip to main content" was used on the answer, so it has more than one entry: on to the question's own.
      else if (leaving.current && onAnswer()) return history.back();
      else if (latest.current) keep.setPutAway(!onAnswer());
      entry.current = history.state;
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [keep]);

  useEffect(() => {
    leaving.current = false;
    if (open && !onAnswer()) history.pushState({ [ENTRY]: true }, "");
    entry.current = history.state;
  }, [open]);

  const back = () => {
    if (leaving.current) return;
    leaving.current = true;
    if (onAnswer()) history.back();
    else keep.setPutAway(true);
  };

  // The shell's links to Ask go back to the question while the answer is on the screen.
  useEffect(() => {
    if (!open) return;
    keep.toQuestion = back;
    return () => void (keep.toQuestion = null);
  }, [keep, open]);

  return { open, reopen: () => keep.setPutAway(false), back };
}
