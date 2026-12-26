"use client";
/** Questions to try, on the sample documents unless others are given (docs/specs/empty-pages.md). Pressing one only fills the box, because asking costs money. */
import { Button } from "@carbon/react";
import { useId } from "react";
import { SAMPLE_QUESTIONS } from "../documents/empty.ts";
import styles from "./live.module.scss";

type Props = { title?: string; questions?: readonly string[]; onPick: (question: string) => void };

export function Suggestions({ title = "Try one of these", questions = SAMPLE_QUESTIONS, onPick }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={styles.intro}>
      <h2 id={id} className={styles.lead}>{title}</h2>
      <ul>
        {questions.map((question) => (
          <li key={question}>
            <Button kind="ghost" size="md" onClick={() => onPick(question)}>{question}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
