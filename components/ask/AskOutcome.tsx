"use client";
/**
 * What came back from a question: its answer card, or why there isn't one. Shows
 * nothing until something has.
 */
import { useEffect, useRef, type ReactNode } from "react";
import styles from "../answer/answer.module.scss";
import { AnswerCard, type OwnDocuments } from "../answer/AnswerCard.tsx";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import { FailedRequest } from "./FailedRequest.tsx";
import { answerName } from "./live.ts";
import type { Outcome } from "./outcome.ts";
import type { useAsk } from "./useAsk.ts";

type Props = Pick<ReturnType<typeof useAsk>, "asked" | "askAgain"> & {
  today: string;
  /** Shown under an answer. */
  note?: ReactNode;
  /** Called each time something comes back, once it is on the page. */
  onArrive?: (result: HTMLDivElement) => void;
  /** What "Reload page" does, when the page keeps something through it. */
  onReload?: () => void;
  /** Called when a retry came back over the daily limit and took the keyboard's place with the card that went. */
  onLimit?: () => void;
  /** Holds back the failure's alert so that the focus, which moves first, is heard before it. */
  alertAfterMs?: number;
  /** What is shown was shown before, and the person has come back to it: it is there and nothing is announced again. */
  quiet?: boolean;
  /** Where each quote of the answer opens. */
  links?: QuoteLinks;
  /** The answer has the page to itself, so its title is the page's main heading. */
  alone?: boolean;
  /** Set in a person's own company. */
  own?: OwnDocuments;
};

export function AskOutcome({ asked, askAgain, today, note, onArrive, onReload, onLimit, alertAfterMs, quiet, links, alone, own }: Props) {
  const outcome = asked?.outcome ?? null;
  const result = useRef<HTMLDivElement>(null);
  const before = useRef<Outcome | null>(null);

  useEffect(() => {
    // The pressed "Ask again" can go with the failure it was on, and take the
    // keyboard's place on the page with it.
    const cameAfterFailure = before.current?.failure && before.current !== outcome;
    const lostFocus = cameAfterFailure && document.activeElement === document.body;
    if (lostFocus) {
      // Over the daily limit there is no card to take it: the page says where it goes.
      if (outcome?.failure?.resetsAt) onLimit?.();
      else result.current?.focus();
    }
    if (outcome && outcome !== before.current && result.current) onArrive?.(result.current);
    before.current = outcome;
  }, [outcome]);

  // The daily limit is about the day and not this question: the page says it at the box, with no card.
  if (!asked || !outcome || outcome.failure?.resetsAt) return null;
  const { question, as_of } = asked.input;
  return (
    <div ref={result} className={styles.result} role="group" aria-label={outcome.answer ? answerName(question) : "Result"} tabIndex={-1}>
      {outcome.answer ? (
        <>
          <AnswerCard answer={outcome.answer} today={today} links={links} alone={alone} own={own} startsOpen={asked.steps.length > 0} />
          {note}
        </>
      ) : (
        <FailedRequest
          question={question}
          asOf={as_of ?? today}
          today={today}
          failure={outcome.failure}
          waiting={asked.waiting}
          onAskAgain={askAgain}
          onReload={onReload}
          alertAfterMs={alertAfterMs}
          quiet={quiet}
        />
      )}
    </div>
  );
}
