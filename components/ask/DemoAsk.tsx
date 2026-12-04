"use client";
/**
 * The Ask page in read-only demo mode (docs/specs/s4b-1c-demo-page.md): a company's
 * recorded questions beside the answer to the one picked. Picking sends the question
 * with its own date. Nothing here can ask a question of its own.
 */
import { InlineLoading } from "@carbon/react";
import { useRef, useState } from "react";
import type { DemoQuestion } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { AskOutcome } from "./AskOutcome.tsx";
import { demoFailureOf } from "./demo.ts";
import { DemoList } from "./DemoList.tsx";
import styles from "./demo.module.scss";
import { useSecondsLeft } from "./RetryButton.tsx";
import { useAsk } from "./useAsk.ts";

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** YYYY-MM-DD, in UTC. */
  today: string;
};

export function DemoAsk({ company, companies, today }: Props) {
  const { asked, ask, askAgain } = useAsk(demoFailureOf);
  const [picked, setPicked] = useState<DemoQuestion | null>(null);
  /** What had the focus when a question was picked, until its answer comes. */
  const pickedFrom = useRef<Element | null | undefined>(undefined);

  // After too many requests, no question can be picked until "Ask again" can be pressed.
  const failure = asked?.outcome?.failure;
  const waitLeft = useSecondsLeft(failure ? failure.at + failure.waitSeconds * 1000 : 0);

  function pick(question: DemoQuestion) {
    pickedFrom.current = document.activeElement;
    setPicked(question);
    ask({ question: question.question, as_of: question.as_of });
  }

  function arrive(result: HTMLDivElement) {
    const from = pickedFrom.current;
    pickedFrom.current = undefined;
    if (from === undefined) return;
    // Unless the reader has moved on. A click that didn't focus the question leaves the body,
    // and a question disabled by the wait hands the focus to the list around it.
    const focused = document.activeElement;
    const stayed = focused === from || focused === document.body || (from && focused?.contains(from));
    if (!stayed) return;
    // Focus alone shows the end of an answer taller than the screen. Its start goes below the header.
    result.focus({ preventScroll: true });
    const { top, bottom } = result.getBoundingClientRect();
    const belowHeader = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart) || 0;
    const fits = top >= belowHeader && bottom <= window.innerHeight;
    const startsHigh = top >= belowHeader && top < window.innerHeight / 2;
    if (!fits && !startsHigh) result.scrollIntoView({ block: "start" });
  }

  // Under the card, worded so it isn't read as the date the answer applies to. Left off
  // the replay's "not in the demo" card, since that question was never recorded.
  const recorded = picked && asked?.outcome?.answer?.provider !== "replay" && (
    <p className={styles.recorded}>This answer was recorded on {longDate(picked.recorded_at.slice(0, 10))}.</p>
  );

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className={styles.title}>Ask</h1>
        <p className={styles.lead}>
          A read-only demo for {company.name}. Pick a question to see the answer Canon recorded for it.
        </p>
      </header>
      <div className={styles.columns}>
        <DemoList company={company} companies={companies} disabled={waitLeft > 0} onPick={pick} />
        <div>
          {asked?.waiting && !asked.outcome && (
            <InlineLoading className={styles.loading} description="Loading the recorded answer" />
          )}
          <AskOutcome asked={asked} askAgain={askAgain} today={today} note={recorded} onArrive={arrive} />
        </div>
      </div>
    </div>
  );
}
