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

type Props = { answer: Answer; openConflicts: readonly logic.OpenConflict[]; today: string };

export function AnswerCard({ answer, openConflicts, today }: Props) {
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
      {answer.escalate ? <Escalation answer={answer} /> : <Answered answer={answer} openConflicts={openConflicts} />}
    </article>
  );
}

function Answered({ answer, openConflicts }: Omit<Props, "today">) {
  const conflicts = logic.sharedConflicts(answer.citations, openConflicts);
  const disagreement = conflicts.map((c) => c.title).join(". ");
  const confidence = CONFIDENCE_LABELS[answer.confidence];
  return (
    <>
      {conflicts.length > 0 && (
        <InlineNotification
          className={styles.marker}
          kind="warning"
          lowContrast
          hideCloseButton
          title="Sources disagree"
          subtitle={disagreement}
        />
      )}
      <Tile decorator={<AnswerExplanation answer={answer} />}>
        <Part label="Answer" tag={confidence && <Tag type="gray">{confidence}</Tag>} text={answer.answer} />
      </Tile>
      <Quotes citations={answer.citations} asOf={answer.as_of} conflicting={new Set(conflicts.flatMap((c) => c.between))} />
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
