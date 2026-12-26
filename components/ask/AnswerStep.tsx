"use client";
/**
 * Step 2 of the Ask page (docs/specs/ask-two-steps.md): one answer with all of its quotes, the way back to the question,
 * and the clause a quote opens. The shell hides its left nav while this is on the page, by `data-ask-step`.
 */
import { ArrowLeft } from "@carbon/icons-react";
import { Button } from "@carbon/react";
import { useState, type ReactNode } from "react";
import type { OwnDocuments } from "../answer/AnswerCard.tsx";
import { beside, ClausePanel } from "../clause/ClausePanel.tsx";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import type { Asked } from "./askKeep.ts";
import { AskOutcome } from "./AskOutcome.tsx";
import { answerName } from "./live.ts";
import { useAnnouncement } from "./RetryButton.tsx";
import styles from "./steps.module.scss";
import { FoldingAway } from "./Watching.tsx";
import { countLine, unquoted } from "./watch.ts";
import watch from "./watch.module.scss";

type Props = {
  company: TenantOption;
  asked: Asked;
  today: string;
  links: QuoteLinks;
  /** What the way back says. */
  back: string;
  onBack: () => void;
  /** The page opened on this step, from another page, so the reader is where they were. */
  withPage: boolean;
  /** The answer was shown before the page was left. */
  quiet: boolean;
  /** Nobody has seen this answer yet, so the rules it was written from are still on the page and fold away. */
  fresh?: boolean;
  /** Shown under the answer. */
  note?: ReactNode;
  /** Set in a person's own company. */
  own?: OwnDocuments;
};

export function AnswerStep({ company, asked, today, links, back, onBack, withPage, quiet, fresh = false, note, own }: Props) {
  const [said, say] = useState("");
  const status = useAnnouncement(said);
  const [folding] = useState(fresh);
  const answer = asked.outcome?.answer;
  const count = answer && countLine(asked.steps, answer);

  function arrive(result: HTMLDivElement) {
    if (!withPage) {
      // The question went with step 1, so the focus comes here, and the page starts at its top.
      result.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      return;
    }
    // The menu link that led here goes with the left nav on a wide screen, and would take the focus with it.
    const at = document.activeElement;
    if (at && at !== document.body && at.getClientRects().length === 0) result.focus({ preventScroll: true });
    else if (!quiet) say(answerName(asked.input.question));
  }

  return (
    <div data-ask-step="answer" className={beside(links)}>
      <div className={styles.column}>
        <Button kind="ghost" size="md" className={styles.back} onClick={onBack}>
          <ArrowLeft aria-hidden />
          {back}
        </Button>
        <AskOutcome asked={asked} askAgain={() => {}} today={today} note={<>{count && <p className={watch.count}>{count}</p>}{note}</>} onArrive={arrive} links={links} alone own={own} />
        {answer && folding && <FoldingAway rules={unquoted(asked.steps, answer)} />}
        <div role="status" className="cds--visually-hidden">
          {status}
        </div>
      </div>
      <ClausePanel company={company} links={links} />
    </div>
  );
}
