"use client";
/**
 * The daily limit (docs/specs/s4b-2b-limits-and-failures.md), above Ask and not in a card: it is about
 * the day and not this question. Its text is Ask's description, and it is announced once, after the
 * focus has settled. A change in its words later ("tomorrow" going) is not announced.
 */
import { InlineNotification } from "@carbon/react";
import { useState } from "react";
import answer from "../answer/answer.module.scss";
import styles from "./live.module.scss";
import { useAlerting } from "./RetryButton.tsx";

/** How long the alert is left live: long enough to be announced. */
const ANNOUNCED_MS = 3000;

type Props = {
  /** What Ask points to as its description. */
  id: string;
  title: string;
  rest: string;
  alertAfterMs: number;
  /** The person was shown it already and has come back to it: it is there, and not announced again. */
  quiet?: boolean;
};

export function LimitNotice({ id, title, rest, alertAfterMs, quiet: wasTold }: Props) {
  // As it was when this message came.
  const [quiet] = useState(wasTold);
  const alerting = useAlerting(alertAfterMs);
  const announced = useAlerting(alertAfterMs + ANNOUNCED_MS);
  return (
    <div id={id} className={styles.limit}>
      {/* A new one once it is an alert, so that the message is announced then. After that it stops being live. */}
      <InlineNotification
        key={String(alerting)}
        className={answer.marker}
        kind="warning"
        role={alerting && !announced && !quiet ? "alert" : "log"}
        aria-live={announced || quiet ? "off" : undefined}
        lowContrast
        hideCloseButton
        title={title}
        subtitle={rest}
      />
    </div>
  );
}
