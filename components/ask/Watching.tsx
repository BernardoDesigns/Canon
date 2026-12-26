"use client";
/**
 * The wait between a question and its answer (docs/sketches/watch-canon-work/): the question, what Canon does now, and the rules it
 * picked to read. Afterwards the rules the answer doesn't quote fold away under it. The page announces the steps.
 */
import { InlineLoading } from "@carbon/react";
import { useEffect, useRef, useState } from "react";
import type { Step } from "../../lib/kb/types.ts";
import live from "./live.module.scss";
import { ASKING, STILL_WORKING } from "./live.ts";
import { pickedRules, stepText } from "./watch.ts";
import styles from "./watch.module.scss";

type Rule = ReturnType<typeof pickedRules>[number];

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
  useEffect(() => {
    if (!focus) return;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);
  // A question longer than the screen would hide the step and the rules under it, so the page moves to them. Not once the person has scrolled.
  const picked = pickedRules(steps);
  const putAt = useRef<number | null>(null);
  useEffect(() => {
    const moved = putAt.current !== null && Math.abs(window.scrollY - putAt.current) > 1;
    if (!focus || moved) return;
    if (putAt.current || step.current!.getBoundingClientRect().bottom > window.innerHeight) step.current!.scrollIntoView({ block: "center" });
    putAt.current = window.scrollY;
  }, [picked.length]);
  // What was here when the person came back is there at once, and doesn't come in again.
  const [arriving] = useState(focus || !picked.length);
  const now = steps.at(-1);
  // A step that says something new isn't covered by it.
  const late = stillWorking && now?.step !== "check" && !(now?.step === "write" && now.failed);
  return (
    <>
      <header>
        <p className={styles.yours}>Your question</p>
        <h1 ref={title} tabIndex={-1} className={styles.question}>{question}</h1>
      </header>
      {/* Carbon's own spinner, but not its live region: the page has one announcement. */}
      <InlineLoading ref={step} className={late ? live.stillWorking : undefined} aria-live="off" description={late ? STILL_WORKING : stepText(steps) || ASKING} />
      <Rules rules={picked} className={arriving ? styles.arriving : ""} />
    </>
  );
}

/** The rules an answer didn't quote, folding away once. Nobody needs them read out: they are on their way off the page. */
export function FoldingAway({ rules }: { rules: readonly Rule[] }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <div aria-hidden className={styles.fold} onAnimationEnd={() => setGone(true)}>
      <Rules rules={rules} />
    </div>
  );
}

function Rules({ rules, className = "" }: { rules: readonly Rule[]; className?: string }) {
  if (!rules.length) return null;
  return (
    <ul className={`${styles.rules} ${className}`} aria-label="Rules Canon picked">
      {rules.map(({ id, title, quote }) => (
        <li key={id}>
          <strong>{title}</strong>
          <span>{quote}</span>
        </li>
      ))}
    </ul>
  );
}
