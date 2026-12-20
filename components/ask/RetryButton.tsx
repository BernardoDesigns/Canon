"use client";
/**
 * Sends a question again, or loads something again. During a wait it is disabled
 * and counts down, then enables itself. A screen reader hears the wait start and
 * end, not every second.
 */
import { Button } from "@carbon/react";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import styles from "../answer/answer.module.scss";
import { inSeconds, type Failure } from "./outcome.ts";

/** In place of the button's usual action when nothing more can be asked. */
export const RELOAD = "Reload page";
const TICK_MS = 250;
/** How long the status region stays empty before a message, so that the first is heard too. */
const EMPTY_MS = 100;
/** How long a message stays: long enough to be announced, not long enough to be read when it's out of date. */
const ANNOUNCED_MS = 3000;

type Props = {
  failure: Failure;
  waiting: boolean;
  onRetry: () => void;
  /** What pressing it does, and what it says while it does. */
  action?: string;
  acting?: string;
  /** Longer than usual when something else has to be heard first. */
  announceAfterMs?: number;
  /** Shown before and come back to: what it says on arriving is not announced again, only what changes after. */
  quiet?: boolean;
};

export function RetryButton({ failure, waiting, onRetry, action = "Ask again", acting = "Asking again", announceAfterMs, quiet }: Props) {
  const { at, waitSeconds } = failure;
  const secondsLeft = useSecondsLeft(at + waitSeconds * 1000);
  // What is left when this failure is first shown, which is less than the whole wait when the reply came while the page was away.
  const waitToSay = useMemo(() => secondsLeft, [at]);
  const youCan = `You can ${action.toLowerCase()}`;
  let message = "";
  if (waiting) message = `${acting}.`;
  else if (secondsLeft > 0) message = `${youCan} ${inSeconds(waitToSay)}.`;
  else if (waitSeconds > 0) message = `${youCan} now.`;
  const [onArriving] = useState(message);
  const status = useAnnouncement(quiet && message === onArriving ? "" : message, { afterMs: announceAfterMs });

  // Not the disabled attribute: that would drop the keyboard's place on the page.
  const disabled = waiting || secondsLeft > 0;
  return (
    <>
      <Button
        size="lg"
        className={disabled ? `cds--btn--disabled ${styles.disabled}` : undefined}
        aria-disabled={disabled}
        onClick={disabled ? undefined : onRetry}
      >
        <span className={styles.oneCell}>
          <span>
            {waiting ? acting : action}
            {/* Left out of the button's name, which a screen reader repeats each time it changes. */}
            {secondsLeft > 0 && <span aria-hidden> {inSeconds(secondsLeft)}</span>}
          </span>
          <span className={styles.heldSpace} aria-hidden>
            {waitSeconds > 0 ? `${action} ${inSeconds(waitSeconds)}` : acting}
          </span>
        </span>
      </Button>
      <span role="status" className="cds--visually-hidden">
        {status}
      </span>
    </>
  );
}

/**
 * A message for a status region, there only while it is announced. `emptyAtOnce`, so
 * that a message that comes back before the region would have emptied is heard again.
 */
export function useAnnouncement(message: string, { afterMs = EMPTY_MS, emptyAtOnce = false } = {}): string {
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    if (emptyAtOnce) setAnnounced("");
    const announce = setTimeout(() => setAnnounced(message), afterMs);
    const clear = setTimeout(() => setAnnounced(""), afterMs + ANNOUNCED_MS);
    return () => {
      clearTimeout(announce);
      clearTimeout(clear);
    };
  }, [message, afterMs, emptyAtOnce]);
  return announced;
}

/** False until `afterMs` has passed. A notification is on the page without being an alert until then, so that the focus is heard first. */
export function useAlerting(afterMs: number): boolean {
  const [alerting, setAlerting] = useState(afterMs === 0);
  useEffect(() => {
    const timer = setTimeout(() => setAlerting(true), afterMs);
    return () => clearTimeout(timer);
  }, [afterMs]);
  return alerting;
}

/** What `read` says now. It is read again every tick, and the page renders again only when it says something else. Empty reads nothing. */
export function useWatched(read: () => string): string {
  const [, render] = useReducer((renders: number) => renders + 1, 0);
  const now = read();
  useEffect(() => {
    if (!now) return;
    const timer = setInterval(() => read() !== now && render(), TICK_MS);
    return () => clearInterval(timer);
  });
  return now;
}

/** Whether `isReached` says so. It is asked again every tick, and the page renders again once, when it does, and not before. */
export function useReached(isReached: () => boolean): boolean {
  const [, render] = useReducer((renders: number) => renders + 1, 0);
  const latest = useRef(isReached);
  latest.current = isReached;
  const reached = isReached();
  useEffect(() => {
    if (reached) return;
    const timer = setInterval(() => latest.current() && render(), TICK_MS);
    return () => clearInterval(timer);
  }, [reached]);
  return reached;
}

/** Whole seconds until a moment (epoch ms), counted down. */
export function useSecondsLeft(until: number): number {
  const [, tick] = useReducer((ticks: number) => ticks + 1, 0);
  const secondsLeft = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const counting = secondsLeft > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [counting]);
  return secondsLeft;
}
