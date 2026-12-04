"use client";
/**
 * A question that got no answer: what happened, and what to do next. Laid out
 * like the answer card it stands in for.
 */
import { InlineNotification } from "@carbon/react";
import { useId } from "react";
import { longDate } from "../answer/answer.ts";
import styles from "../answer/answer.module.scss";
import { CopyForHuman } from "../answer/CopyForHuman.tsx";
import { failureHandoff, type Failure } from "./outcome.ts";
import { RELOAD, RetryButton } from "./RetryButton.tsx";

type Props = {
  question: string;
  asOf: string;
  failure: Failure;
  /** The same question has been asked again and nothing has come back yet. */
  waiting: boolean;
  onAskAgain: () => void;
};

export function FailedRequest({ question, asOf, failure, waiting, onAskAgain }: Props) {
  const titleId = useId();
  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title}>{question}</h2>
        <p className={styles.asOf}>As of {longDate(asOf)}</p>
      </header>
      {/* A new one for each failure, so the same message is announced again. */}
      <InlineNotification
        key={failure.at}
        className={styles.marker}
        kind={failure.waitSeconds > 0 ? "warning" : "error"}
        role="alert"
        lowContrast
        hideCloseButton
        title="This question wasn't answered"
        subtitle={failure.why}
      />
      <div className={styles.actions}>
        {/* One button for both, so that it keeps the focus when asking again finds nothing more can be asked. */}
        {failure.ended ? (
          <RetryButton failure={failure} waiting={waiting} onRetry={() => window.location.reload()} action={RELOAD} acting={RELOAD} />
        ) : (
          failure.canAskAgain && <RetryButton failure={failure} waiting={waiting} onRetry={onAskAgain} />
        )}
        <CopyForHuman
          text={failureHandoff(question, asOf, failure.why)}
          contents="the question, its date and what happened"
        />
      </div>
    </article>
  );
}
