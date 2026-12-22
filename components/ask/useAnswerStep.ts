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

  useEffect(() => {
    const page = location.pathname;
    const moved = () => {
      // Going to another page is not a step of this one.
      if (location.pathname === page && latest.current) keep.setPutAway(!onAnswer());
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [keep]);

  useEffect(() => {
    leaving.current = false;
    if (open && !onAnswer()) history.pushState({ [ENTRY]: true }, "");
  }, [open]);

  return {
    open,
    reopen: () => keep.setPutAway(false),
    back: () => {
      if (leaving.current) return;
      leaving.current = true;
      if (onAnswer()) history.back();
      else keep.setPutAway(true);
    },
  };
}
