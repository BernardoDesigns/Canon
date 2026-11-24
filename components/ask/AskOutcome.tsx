"use client";
/**
 * What came back from a question: its answer card, or why there isn't one. Shows
 * nothing until something has.
 */
import { useEffect, useRef } from "react";
import styles from "../answer/answer.module.scss";
import { AnswerCard } from "../answer/AnswerCard.tsx";
import { FailedRequest } from "./FailedRequest.tsx";
import type { Outcome } from "./outcome.ts";
import type { useAsk } from "./useAsk.ts";

type Props = Pick<ReturnType<typeof useAsk>, "asked" | "askAgain"> & { today: string };

export function AskOutcome({ asked, askAgain, today }: Props) {
  const outcome = asked?.outcome ?? null;
  const result = useRef<HTMLDivElement>(null);
  const before = useRef<Outcome | null>(null);

  useEffect(() => {
    // The pressed "Ask again" can go with the failure it was on, and take the
    // keyboard's place on the page with it.
    const cameAfterFailure = before.current?.failure && before.current !== outcome;
    if (cameAfterFailure && document.activeElement === document.body) result.current?.focus();
    before.current = outcome;
  }, [outcome]);

  if (!asked || !outcome) return null;
  const { question, as_of } = asked.input;
  return (
    <div ref={result} className={styles.result} role="group" aria-label="Result" tabIndex={-1}>
      {outcome.answer ? (
        <AnswerCard answer={outcome.answer} today={today} />
      ) : (
        <FailedRequest
          question={question}
          asOf={as_of ?? today}
          failure={outcome.failure}
          waiting={asked.waiting}
          onAskAgain={askAgain}
        />
      )}
    </div>
  );
}
