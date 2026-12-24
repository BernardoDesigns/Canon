"use client";
/** Questions to try on the sample documents (docs/specs/empty-pages.md). Pressing one only fills the box, because asking costs money. */
import { Button } from "@carbon/react";
import { useId } from "react";
import { SAMPLE_QUESTIONS } from "../documents/empty.ts";
import styles from "./live.module.scss";

export function Suggestions({ onPick }: { onPick: (question: string) => void }) {
  const title = useId();
  return (
    <section aria-labelledby={title} className={styles.intro}>
      <h2 id={title} className={styles.lead}>Try one of these</h2>
      <ul>
        {SAMPLE_QUESTIONS.map((question) => (
          <li key={question}>
            <Button kind="ghost" size="md" onClick={() => onPick(question)}>{question}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
