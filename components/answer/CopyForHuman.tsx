"use client";
/**
 * Copies an escalation's handoff and says what happened. The message stays
 * until the next press: no timer takes it away.
 */
import { Copy } from "@carbon/icons-react";
import { Button, preview__IconIndicator as IconIndicator } from "@carbon/react";
import { useState } from "react";
import styles from "./answer.module.scss";

export function CopyForHuman({ text }: { text: string }) {
  const [result, setResult] = useState<"copied" | "blocked" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      // No clipboard here, or the browser refused.
      setResult("blocked");
    }
  }

  return (
    <div className={styles.handoff}>
      <Button kind="tertiary" size="lg" renderIcon={Copy} onClick={copy}>
        Copy for a human
      </Button>
      <div role="status">
        {result === "copied" && <IconIndicator className={styles.status} kind="succeeded" label="Copied: the question, the as-of date and the reason" />}
        {result === "blocked" && <IconIndicator className={styles.status} kind="failed" label="Copying is blocked here. Select the text above and copy it yourself" />}
      </div>
    </div>
  );
}
