"use client";
/**
 * One answer from a company's knowledge base (docs/specs/s4a-answer-card.md).
 * Takes the answer and "today" (YYYY-MM-DD) as props and fetches nothing. An
 * escalation's reason has Carbon's AI look only when a model wrote it.
 */
import { InlineNotification, Tag, Tile } from "@carbon/react";
import { useId, type ReactNode } from "react";
import type { Answer } from "../../lib/kb/types.ts";
import * as logic from "./answer.ts";
import styles from "./answer.module.scss";
import { AnswerExplanation } from "./AnswerExplanation.tsx";
import { CopyForHuman } from "./CopyForHuman.tsx";
import { Quotes } from "./Quotes.tsx";

const CONFIDENCE_LABELS = { high: null, medium: "Medium confidence", low: "Low confidence" } as const;

export function AnswerCard({ answer, today }: { answer: Answer; today: string }) {
  const titleId = useId();
  const asOf = logic.asOfLabel(answer.as_of, today);
  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {answer.escalate ? logic.ESCALATION_TITLES[logic.escalationCause(answer)] : answer.question}
        </h2>
        {answer.escalate && <p className={styles.reading}>{answer.question}</p>}
        {asOf && <p className={styles.asOf}>{asOf}</p>}
      </header>
      {answer.escalate ? <Escalation answer={answer} /> : <Answered answer={answer} />}
    </article>
  );
}

function Answered({ answer }: { answer: Answer }) {
  const confidence = CONFIDENCE_LABELS[answer.confidence];
  const conflicting = new Set(answer.conflicts.flatMap((conflict) => conflict.between));
  return (
    <>
      {Object.entries(logic.conflictMarkers(answer)).map(
        ([marker, conflicts]) =>
          conflicts.length > 0 && (
            <InlineNotification
              key={marker}
              className={styles.marker}
              kind="warning"
              lowContrast
              hideCloseButton
              title={marker}
              subtitle={conflicts.map((conflict) => conflict.title).join(". ")}
            />
          ),
      )}
      <Tile decorator={<AnswerExplanation answer={answer} />}>
        <Part label="Answer" tag={confidence && <Tag type="gray">{confidence}</Tag>} text={answer.answer} />
      </Tile>
      <Quotes citations={answer.citations} asOf={answer.as_of} conflicting={conflicting} />
    </>
  );
}

function Escalation({ answer }: { answer: Answer }) {
  const handoff = logic.handoffText(answer);
  return (
    <>
      <Tile decorator={logic.modelWroteReason(answer) && <AnswerExplanation answer={answer} />}>
        <Part label="Reason" text={logic.escalationReason(answer)} />
      </Tile>
      <CopyForHuman key={handoff} text={handoff} />
    </>
  );
}

function Part({ label, tag, text }: { label: string; tag?: ReactNode; text: string | null }) {
  return (
    <>
      <div className={styles.partHead}>
        <span className={styles.label}>{label}</span>
        {tag}
      </div>
      <p className={styles.reading}>{text}</p>
    </>
  );
}
