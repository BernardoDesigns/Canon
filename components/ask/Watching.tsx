"use client";
/**
 * The wait between a question and its answer (docs/sketches/slower-steps/): the question, what Canon does now, and the rules it
 * picked to read, each with a spinner until it is read. Afterwards they fold away under the answer. The page announces the steps.
 */
import { CheckmarkFilled } from "@carbon/icons-react";
import { InlineLoading } from "@carbon/react";
import { useEffect, useRef, useState } from "react";
import type { Step } from "../../lib/kb/types.ts";
import live from "./live.module.scss";
import { ASKING, STILL_WORKING } from "./live.ts";
import { isNews, pickedRules, readingOf, stepText } from "./watch.ts";
import styles from "./watch.module.scss";

type Props = {
  question: string;
  steps: readonly Step[];
  /** The answer has been a while in the writing. */
  stillWorking: boolean;
  /** Someone has just asked, so the focus comes here. Not when they come back to a question that is still out. */
  focus: boolean;
};

export function Watching({ question, steps, stillWorking, focus }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const step = useRef<HTMLDivElement>(null);
  /** Where the page put itself, to tell when the person has scrolled. */
  const putAt = useRef<number | null>(null);
  useEffect(() => {
    if (!focus) return;
    putAt.current = null;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);
  // A question longer than the screen would hide the step and the rules under it, so the page moves to them. Not once the person has scrolled.
  const picked = pickedRules(steps);
  useEffect(() => {
    const moved = putAt.current !== null && Math.abs(window.scrollY - putAt.current) > 1;
    if (!focus || moved) return;
    if (putAt.current || step.current!.getBoundingClientRect().bottom > window.innerHeight) step.current!.scrollIntoView({ block: "center" });
    putAt.current = window.scrollY;
  }, [picked.length]);
  // What was here when the person came back is there at once, and doesn't come in again.
  const [arriving] = useState(focus || !picked.length);
  const reading = readingOf(steps);
  // Nor do the checks come again to someone who comes back while Canon reads.
  const [backWhileReading] = useState(!focus && reading === "reading");
  const late = stillWorking && !isNews(steps);
  return (
    <>
      <header>
        <p className={styles.yours}>Your question</p>
        <h1 ref={title} tabIndex={-1} className={styles.question}>{question}</h1>
      </header>
      {/* Carbon's own spinner, but not its live region: the page has one announcement. */}
      <InlineLoading ref={step} className={late ? live.stillWorking : undefined} aria-live="off" description={late ? STILL_WORKING : stepText(steps) || ASKING} />
      <Rules rules={picked} reading={backWhileReading ? "read" : reading} className={arriving ? styles.arriving : ""} />
    </>
  );
}

/** The rules an answer was written from, folding away once. Nobody needs them read out: they are on their way off the page. */
export function FoldingAway({ steps }: { steps: readonly Step[] }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  // Its own animation, and not one of a spinner inside it.
  return (
    <div aria-hidden className={styles.fold} onAnimationEnd={(e) => e.target === e.currentTarget && setGone(true)}>
      <Rules rules={pickedRules(steps)} reading={readingOf(steps) === "waiting" ? "waiting" : "read"} />
    </div>
  );
}

type RulesProps = { rules: ReturnType<typeof pickedRules>; reading: ReturnType<typeof readingOf>; className?: string };

function Rules({ rules, reading, className = "" }: RulesProps) {
  if (!rules.length) return null;
  return (
    <ul className={`${styles.rules} ${styles[reading]} ${className}`} aria-label="Rules Canon picked">
      {rules.map(({ id, title, quote }) => (
        <li key={id}>
          <span aria-hidden className={styles.mark}>
            {reading !== "read" && <InlineLoading aria-live="off" />}
            <CheckmarkFilled />
          </span>
          <strong>{title}</strong>
          <span className={styles.quote}>{quote}</span>
        </li>
      ))}
    </ul>
  );
}
