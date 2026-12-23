"use client";
/**
 * One answer from a company's knowledge base (docs/specs/s4a-answer-card.md).
 * Takes the answer and "today" (YYYY-MM-DD) as props and fetches nothing. An
 * escalation's reason has Carbon's AI look only when a model wrote it.
 */
import { Tag, Tile } from "@carbon/react";
import { useId, type ReactNode } from "react";
import type { Answer, TitledAnswer } from "../../lib/kb/types.ts";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import * as logic from "./answer.ts";
import styles from "./answer.module.scss";
import { AnswerExplanation } from "./AnswerExplanation.tsx";
import { CopyForHuman } from "./CopyForHuman.tsx";
import { Sources } from "./Sources.tsx";

const CONFIDENCE_LABELS = { high: null, medium: "Medium confidence", low: "Low confidence" } as const;

type Props = { answer: TitledAnswer; today: string; links?: QuoteLinks; /** Its title is the page's main heading. */ alone?: boolean };

export function AnswerCard({ answer, today, links, alone = false }: Props) {
  const Title = alone ? "h1" : "h2";
  const titleId = useId();
  const asOf = logic.asOfLabel(answer.as_of, today);
  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.head}>
        <Title id={titleId} className={styles.title}>
          {answer.escalate ? logic.ESCALATION_TITLES[logic.escalationCause(answer)] : answer.question}
        </Title>
        {answer.escalate && <p className={styles.reading}>{answer.question}</p>}
        <p className={styles.asOf}>{asOf}</p>
      </header>
      {answer.escalate ? <Escalation answer={answer} /> : <Answered answer={answer} links={links} />}
    </article>
  );
}

function Answered({ answer, links }: { answer: TitledAnswer; links?: QuoteLinks }) {
  const confidence = CONFIDENCE_LABELS[answer.confidence];
  return (
    <Tile decorator={<AnswerExplanation answer={answer} />}>
      <Part label="Answer" tag={confidence && <Tag type="gray" className={styles.confidenceTag}>{confidence}</Tag>} text={answer.answer} />
      <Sources answer={answer} links={links} />
    </Tile>
  );
}

function Escalation({ answer }: { answer: Answer }) {
  return (
    <>
      <Tile decorator={logic.modelWroteReason(answer) && <AnswerExplanation answer={answer} />}>
        <Part label="Reason" text={logic.escalationReason(answer)} />
      </Tile>
      <CopyForHuman text={logic.handoffText(answer)} />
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
