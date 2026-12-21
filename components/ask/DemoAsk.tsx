"use client";
/**
 * The Ask page in read-only demo mode (docs/specs/s4b-1c-demo-page.md): a company's
 * recorded questions beside the answer to the one picked. Picking sends the question
 * with its own date. Nothing here can ask a question of its own.
 */
import { InlineLoading } from "@carbon/react";
import { useEffect, useState } from "react";
import type { DemoQuestion } from "../../lib/kb/types.ts";
import { beside, ClausePanel } from "../clause/ClausePanel.tsx";
import { useQuoteLinks } from "../clause/useQuoteLinks.ts";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { AskOutcome } from "./AskOutcome.tsx";
import { demoFailureOf, recordedNote } from "./demo.ts";
import { DemoList } from "./DemoList.tsx";
import styles from "./demo.module.scss";
import { answerName } from "./live.ts";
import { useAnnouncement, useSecondsLeft } from "./RetryButton.tsx";
import { useArrival } from "./useArrival.ts";
import { useAsk } from "./useAsk.ts";

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** YYYY-MM-DD, in UTC. */
  today: string;
};

export function DemoAsk({ company, companies, today }: Props) {
  // Held above the page, so that opening a quote and coming back finds the question picked and its answer.
  const keep = useAskKeep();
  const { asked, ask, askAgain } = useAsk(demoFailureOf, keep);
  const links = useQuoteLinks(company.id);
  const picked = asked ? keep.picked : null;
  // What was shown when the page was left comes back without being announced or scrolled to again.
  const [shown] = useState(() => (keep.seen && keep.seen === asked?.outcome ? keep.seen : null));
  const quiet = Boolean(shown) && shown === asked?.outcome;
  useEffect(() => {
    if (asked?.outcome) keep.seen = asked.outcome;
  }, [keep, asked?.outcome]);
  const arrival = useArrival();

  // After too many requests, no question can be picked until "Ask again" can be pressed.
  const failure = asked?.outcome?.failure;
  const waitLeft = useSecondsLeft(failure ? failure.at + failure.waitSeconds * 1000 : 0);

  // The reader is elsewhere, so the answer is named where they are.
  const [said, say] = useState("");
  const status = useAnnouncement(said);
  function arrive(result: HTMLDivElement) {
    if (quiet) return;
    const moved = arrival.arrive(result);
    say(!moved && asked?.outcome?.answer ? answerName(asked.input.question) : "");
  }

  function pick(question: DemoQuestion) {
    arrival.sent();
    keep.picked = question;
    ask({ question: question.question, as_of: question.as_of });
  }

  // Under the card, worded so it isn't read as the date the answer applies to. Left off
  // the replay's "not in the demo" card, since that question was never recorded.
  const recorded = picked && asked?.outcome?.answer?.provider !== "replay" && (
    <p className={styles.recorded}>{recordedNote(picked.recorded_at, picked.as_of, today)}</p>
  );

  return (
    <div className={`${styles.page} ${beside(links)}`}>
      <header className={styles.intro}>
        <h1 className={styles.title}>Ask</h1>
        <p className={styles.lead}>
          A read-only demo for {company.name}. Pick a question to see the answer Canon recorded for it.
        </p>
      </header>
      <div className={`${styles.columns} ${links.panel.open ? styles.stacked : ""}`}>
        <DemoList company={company} companies={companies} disabled={waitLeft > 0} onPick={pick} />
        <div>
          {asked?.waiting && !asked.outcome && (
            <InlineLoading className={styles.loading} description="Loading the recorded answer" />
          )}
          <AskOutcome asked={asked} askAgain={askAgain} today={today} note={recorded} onArrive={arrive} quiet={quiet} links={links} />
          <div role="status" className="cds--visually-hidden">
            {status}
          </div>
        </div>
      </div>
      <ClausePanel company={company} links={links} />
    </div>
  );
}
