"use client";
/**
 * The Ask page in read-only demo mode (docs/specs/s4b-1c-demo-page.md), in two steps (docs/specs/ask-two-steps.md): a
 * company's recorded questions, then the answer to the one picked, on its own. Picking sends the question with its own
 * date. Nothing here can ask a question of its own.
 */
import { InlineLoading, Link as CarbonLink } from "@carbon/react";
import { useEffect, useRef, useState } from "react";
import type { DemoQuestion } from "../../lib/kb/types.ts";
import { useQuoteLinks } from "../clause/useQuoteLinks.ts";
import { useDocuments } from "../documents/NeedsDocuments.tsx";
import { unreadLine } from "../documents/empty.ts";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useSamplesAdded } from "../providers/DemoProvider.tsx";
import { Link } from "../shell/link.ts";
import { nameInside, OWN_COMPANY, sectionHref } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { AnswerStep } from "./AnswerStep.tsx";
import { AskOutcome } from "./AskOutcome.tsx";
import { demoFailureOf, isSame, recordedNote, type Dated } from "./demo.ts";
import { DemoList, useDemoQuestions } from "./DemoList.tsx";
import styles from "./demo.module.scss";
import { useSecondsLeft } from "./RetryButton.tsx";
import steps from "./steps.module.scss";
import { useAnswerStep } from "./useAnswerStep.ts";
import { useArrival } from "./useArrival.ts";
import { useAsk } from "./useAsk.ts";

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** YYYY-MM-DD, in UTC. */
  today: string;
};

export const RecordedNote = ({ picked, today }: { picked: Pick<DemoQuestion, "recorded_at" | "as_of">; today: string }) => (
  <p className={styles.recorded}>{recordedNote(picked.recorded_at, picked.as_of, today)}</p>
);

/** The way from an example company to an empty one of the visitor's own. */
export function YourCompany() {
  const added = useSamplesAdded();
  return (
    <p className={styles.lead}>
      {"Or "}
      <CarbonLink as={Link} inline href={sectionHref(OWN_COMPANY, "documents")}>{added ? "go back to your company" : "start with an empty company"}</CarbonLink>
      {added ? " and its documents." : " and add its documents."}
    </p>
  );
}

const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

export function DemoAsk({ company, companies, today }: Props) {
  // Held above the page, so that opening a quote and coming back finds the question picked and its answer.
  const keep = useAskKeep();
  const { asked, ask, askAgain } = useAsk(demoFailureOf, keep);
  const links = useQuoteLinks(company.id);
  const isOwn = company.id === OWN_COMPANY;
  const { setup } = useDocuments();
  const picked = asked ? keep.picked : null;
  const answer = asked?.outcome?.answer;
  const step = useAnswerStep(keep, Boolean(answer));
  // What was shown when the page was left comes back without being announced or scrolled to again.
  const [shown] = useState(() => (keep.seen && keep.seen === asked?.outcome ? keep.seen : null));
  const quiet = Boolean(shown) && shown === asked?.outcome;
  useEffect(() => {
    if (asked?.outcome) keep.seen = asked.outcome;
  }, [keep, asked?.outcome]);
  const arrival = useArrival();
  const list = useDemoQuestions();

  // After too many requests, no question can be picked until "Ask again" can be pressed.
  const failure = asked?.outcome?.failure;
  const waitLeft = useSecondsLeft(failure ? failure.at + failure.waitSeconds * 1000 : 0);

  /** Whether the page opened on the answer, until the person goes back to the list. */
  const openedOnAnswer = useRef(step.open);
  const wasOpen = useRef(step.open);
  /** The question to put the focus on, once the person is back at the list. */
  const [returnTo, setReturnTo] = useState<Dated | null>(null);
  useEffect(() => {
    if (step.open) {
      arrival.settle();
      setReturnTo(null);
    } else {
      openedOnAnswer.current = false;
      if (wasOpen.current) setReturnTo(keep.picked);
    }
    wasOpen.current = step.open;
  }, [step.open]);

  function pick(question: DemoQuestion) {
    // Its answer is already here, so it opens again and nothing is sent.
    if (answer && picked && isSame(picked, question)) return step.reopen();
    arrival.sent();
    setReturnTo(null);
    keep.picked = question;
    ask({ question: question.question, as_of: question.as_of, recorded: true });
  }

  // Under the card, worded so it isn't read as the date the answer applies to. Left off
  // the replay's "not in the demo" card, since that question was never recorded.
  const recorded = picked && answer?.provider !== "replay" && <RecordedNote picked={picked} today={today} />;

  return (
    <>
      {step.open && asked && (
        <AnswerStep
          company={company}
          asked={asked}
          today={today}
          links={links}
          back="All questions"
          onBack={step.back}
          withPage={openedOnAnswer.current}
          quiet={quiet}
          note={recorded}
          own={isOwn ? { unread: setup && unreadLine(setup) } : undefined}
        />
      )}
      {/* Hidden and not taken away, so that the list is there at once, as it was left, when the person comes back to it. */}
      <div hidden={step.open} data-ask-step={step.open ? undefined : "question"}>
        <div className={`${styles.page} ${steps.column}`}>
          <header className={styles.intro}>
            <h1 className={styles.title}>Ask</h1>
            <p className={styles.lead}>
              A read-only demo {isOwn ? "of" : "for"} {nameInside(company)}. Pick a question to see the answer Canon recorded for it.
            </p>
            <p className={styles.lead}>You can't type your own here, because no AI model runs in the demo.</p>
          </header>
          {asked?.waiting && !asked.outcome && (
            // The question picked can be far down the list, so this is brought into view.
            <div ref={intoView}>
              <InlineLoading className={styles.loading} description="Loading the recorded answer" />
            </div>
          )}
          {failure && (
            <AskOutcome
              asked={asked}
              askAgain={askAgain}
              today={today}
              onArrive={(result) => !quiet && arrival.arrive(result)}
              quiet={quiet}
            />
          )}
          <DemoList company={company} companies={companies} list={list} disabled={waitLeft > 0} onPick={pick} returnTo={returnTo} />
          {!isOwn && <YourCompany />}
        </div>
      </div>
    </>
  );
}
