"use client";
/**
 * Sends a question again. During a wait it is disabled and counts down, then
 * enables itself. A screen reader hears the wait start and end, not every second.
 */
import { Button } from "@carbon/react";
import { useEffect, useReducer, useState } from "react";
import styles from "../answer/answer.module.scss";
import { inSeconds, type Failure } from "./outcome.ts";

const TICK_MS = 250;
/** How long the status region is empty before its first message, so that one is heard too. */
const EMPTY_MS = 100;

type Props = { failure: Failure; waiting: boolean; onAskAgain: () => void };

export function AskAgainButton({ failure: { at, waitSeconds }, waiting, onAskAgain }: Props) {
  const secondsLeft = useSecondsLeft(at + waitSeconds * 1000);
  const [announcing, setAnnouncing] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setAnnouncing(true), EMPTY_MS);
    return () => clearTimeout(timer);
  }, []);

  let status = "";
  if (waiting) status = "Asking again.";
  else if (secondsLeft > 0) status = `You can ask again ${inSeconds(waitSeconds)}.`;
  else if (waitSeconds > 0) status = "You can ask again now.";

  // Not the disabled attribute: that would drop the keyboard's place on the page.
  const disabled = waiting || secondsLeft > 0;
  return (
    <>
      <Button
        size="lg"
        className={disabled ? `cds--btn--disabled ${styles.disabled}` : undefined}
        aria-disabled={disabled}
        onClick={disabled ? undefined : onAskAgain}
      >
        <span className={styles.oneCell}>
          <span>
            {waiting ? "Asking again" : "Ask again"}
            {/* Left out of the button's name, which a screen reader repeats each time it changes. */}
            {secondsLeft > 0 && <span aria-hidden> {inSeconds(secondsLeft)}</span>}
          </span>
          <span className={styles.heldSpace} aria-hidden>
            {waitSeconds > 0 ? `Ask again ${inSeconds(waitSeconds)}` : "Asking again"}
          </span>
        </span>
      </Button>
      <span role="status" className="cds--visually-hidden">
        {announcing && status}
      </span>
    </>
  );
}

/** Whole seconds until a moment (epoch ms), counted down. */
function useSecondsLeft(until: number): number {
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
