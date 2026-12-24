"use client";
/**
 * Copies a handoff and says what happened. The message stays until the next
 * press: no timer takes it away.
 */
import { Copy } from "@carbon/icons-react";
import { Button, preview__IconIndicator as IconIndicator } from "@carbon/react";
import { useRef, useState, type ReactNode } from "react";
import styles from "./answer.module.scss";

/** How long the status region stays empty between two messages. */
const EMPTY_MS = 100;

type Outcome = "copied" | "blocked";

async function write(text: string): Promise<Outcome> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    // No clipboard here, or the browser refused.
    return "blocked";
  }
}

type Props = {
  text: string;
  /** What `text` holds, as a list for a person. */
  contents?: string;
  /** A second way on, in the same row. What happened is said under both. */
  beside?: ReactNode;
};

export function CopyForHuman({ text, contents = "the question, the as-of date and the reason", beside }: Props) {
  const [result, setResult] = useState<{ outcome: Outcome; text: string } | null>(null);
  const latestPress = useRef(0);

  async function copy() {
    const press = ++latestPress.current;
    // A screen reader only announces a change, so a second press with the same
    // outcome has to empty the region first, for long enough to be noticed.
    setResult(null);
    const outcome = await write(text);
    setTimeout(() => {
      // An older press can settle last. Only the newest one sets the message.
      if (press === latestPress.current) setResult({ outcome, text });
    }, EMPTY_MS);
  }

  return (
    <div className={styles.handoff}>
      <div className={styles.actions}>
        <Button kind="tertiary" size="lg" renderIcon={Copy} onClick={copy}>
          Copy for a person
        </Button>
        {beside}
      </div>
      <div className={styles.oneCell}>
        {/* Only about the text as it is now: "Copied" isn't true of a newer one. */}
        <div role="status">{result?.text === text && <OutcomeMessage outcome={result.outcome} contents={contents} />}</div>
        {/* Both messages, unseen and unread, so the space for either is always held. */}
        <div className={styles.heldSpace} aria-hidden>
          <OutcomeMessage outcome="copied" contents={contents} />
        </div>
        <div className={styles.heldSpace} aria-hidden>
          <OutcomeMessage outcome="blocked" contents={contents} />
        </div>
      </div>
    </div>
  );
}

function OutcomeMessage({ outcome, contents }: { outcome: Outcome; contents: string }) {
  return outcome === "copied" ? (
    <IconIndicator className={styles.status} kind="succeeded" label={`Copied: ${contents}`} />
  ) : (
    <IconIndicator
      className={styles.status}
      kind="failed"
      label="Copying is blocked here. Select the text above and copy it yourself"
    />
  );
}
