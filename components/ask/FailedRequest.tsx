"use client";
/**
 * A question that got no answer: what happened, and what to do next. Laid out
 * like the answer card it stands in for.
 */
import { InlineNotification } from "@carbon/react";
import { useId } from "react";
import { asOfLabel } from "../answer/answer.ts";
import styles from "../answer/answer.module.scss";
import { CopyForHuman } from "../answer/CopyForHuman.tsx";
import { failureHandoff, type Failure } from "./outcome.ts";
import { RELOAD, RetryButton, useAlerting } from "./RetryButton.tsx";

type Props = {
  question: string;
  asOf: string;
  today: string;
  failure: Failure;
  /** The same question has been asked again and nothing has come back yet. */
  waiting: boolean;
  onAskAgain: () => void;
  /** What "Reload page" does, when the page keeps something through it. */
  onReload?: () => void;
  /** How long the alert waits, so that the focus moving to the card is heard in full first. */
  alertAfterMs?: number;
  /** Shown before and come back to: there, and not announced again. */
  quiet?: boolean;
};

export function FailedRequest({ question, asOf, today, failure, waiting, onAskAgain, onReload = () => window.location.reload(), alertAfterMs = 0, quiet }: Props) {
  const titleId = useId();
  const alerting = useAlerting(alertAfterMs);
  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title}>{question}</h2>
        <p className={styles.asOf}>{asOfLabel(asOf, today)}</p>
      </header>
      {/* A new one for each failure, so the same message is announced again. */}
      <InlineNotification
        key={`${failure.at}${alerting && !quiet}`}
        aria-live={quiet ? "off" : undefined}
        className={styles.marker}
        kind={failure.waitSeconds > 0 ? "warning" : "error"}
        role={alerting && !quiet ? "alert" : "log"}
        lowContrast
        hideCloseButton
        title="This question wasn't answered"
        subtitle={failure.why}
      />
      <div className={styles.actions}>
        {/* One button for both, so that it keeps the focus when asking again finds nothing more can be asked. */}
        {failure.ended ? (
          <RetryButton failure={failure} waiting={waiting} onRetry={onReload} action={RELOAD} acting={RELOAD} quiet={quiet} />
        ) : (
          failure.canAskAgain && <RetryButton failure={failure} waiting={waiting} onRetry={onAskAgain} quiet={quiet} />
        )}
        <CopyForHuman
          text={failureHandoff(question, asOf, failure.why)}
          contents="the question, its date and what happened"
        />
      </div>
    </article>
  );
}
