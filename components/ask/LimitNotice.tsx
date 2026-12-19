"use client";
/**
 * The daily limit (docs/specs/s4b-2b-limits-and-failures.md), above Ask and not in a card: it is about
 * the day and not this question. Its text is Ask's description, and it is announced once, after the
 * focus has settled.
 */
import { InlineNotification } from "@carbon/react";
import answer from "../answer/answer.module.scss";
import styles from "./live.module.scss";
import { limitMessage } from "./outcome.ts";
import { useAlerting } from "./RetryButton.tsx";

type Props = {
  /** What Ask points to as its description. */
  id: string;
  /** When the next UTC day starts (epoch ms). */
  resetsAt: number;
  alertAfterMs: number;
};

export function LimitNotice({ id, resetsAt, alertAfterMs }: Props) {
  const alerting = useAlerting(alertAfterMs);
  const [title, rest] = limitMessage(resetsAt);
  return (
    <div id={id} className={styles.limit}>
      {/* A new one once it is an alert, so that the message is announced then. */}
      <InlineNotification
        key={String(alerting)}
        className={answer.marker}
        kind="warning"
        role={alerting ? "alert" : "log"}
        lowContrast
        hideCloseButton
        title={title}
        subtitle={rest}
      />
    </div>
  );
}
