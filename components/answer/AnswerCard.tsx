"use client";
/**
 * One answer from a company's knowledge base (docs/specs/s4a-answer-card.md).
 * Takes the answer and "today" (YYYY-MM-DD) as props and fetches nothing. An
 * escalation's reason has Carbon's AI look only when a model wrote it.
 */
import { Upload } from "@carbon/icons-react";
import { Button, Tag, Tile } from "@carbon/react";
import { useId, type ReactNode } from "react";
import type { Answer, TitledAnswer } from "../../lib/kb/types.ts";
import { Link } from "../shell/link.ts";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import * as logic from "./answer.ts";
import styles from "./answer.module.scss";
import { AnswerExplanation } from "./AnswerExplanation.tsx";
import { CopyForHuman } from "./CopyForHuman.tsx";
import { Sources } from "./Sources.tsx";

const CONFIDENCE_LABELS = { high: null, medium: "Medium confidence", low: "Low confidence" } as const;

/** A person's own documents: where to add one, when they can, and the line that names those Canon couldn't read. */
export type OwnDocuments = { href?: string; unread: string | null };

type Props = { answer: TitledAnswer; today: string; links?: QuoteLinks; /** Its title is the page's main heading. */ alone?: boolean; own?: OwnDocuments; /** Its sources start open: whoever asked watched them being read. */ startsOpen?: boolean };

export function AnswerCard({ answer, today, links, alone = false, own, startsOpen }: Props) {
  const Title = alone ? "h1" : "h2";
  const titleId = useId();
  /** Only a question no rule settles can be helped by another document. */
  const cause = answer.escalate ? logic.escalationCause(answer) : null;
  const unsettled = cause === "noClause" ? own : undefined;
  const asOf = logic.asOfLabel(answer.as_of, today);
  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.head}>
        <Title id={titleId} className={styles.title}>
          {unsettled ? logic.NOT_SETTLED : cause ? logic.ESCALATION_TITLES[cause] : answer.question}
        </Title>
        {answer.escalate && <p className={styles.reading}>{answer.question}</p>}
        <p className={styles.asOf}>{asOf}</p>
      </header>
      {answer.escalate ? <Escalation answer={answer} own={unsettled} /> : <Answered answer={answer} links={links} startsOpen={startsOpen} />}
    </article>
  );
}

function Answered({ answer, links, startsOpen }: Pick<Props, "answer" | "links" | "startsOpen">) {
  const confidence = CONFIDENCE_LABELS[answer.confidence];
  return (
    <Tile decorator={<AnswerExplanation answer={answer} />}>
      <Part label="Answer" tag={confidence && <Tag type="gray" className={styles.confidenceTag}>{confidence}</Tag>} text={answer.answer} />
      <Sources answer={answer} links={links} startsOpen={startsOpen} />
    </Tile>
  );
}

function Escalation({ answer, own }: { answer: Answer; own?: OwnDocuments }) {
  return (
    <>
      <Tile decorator={logic.modelWroteReason(answer) && <AnswerExplanation answer={answer} />}>
        <Part label="Reason" text={logic.escalationReason(answer)} />
      </Tile>
      {/* Canon's own words, so not in the tile, which has the look of what a model wrote. */}
      {own?.unread && <p className={styles.reading}>{own.unread}</p>}
      <CopyForHuman
        text={logic.handoffText(answer)}
        beside={own?.href && <Button as={Link} kind="ghost" size="lg" renderIcon={Upload} href={own.href}>Add a document that does</Button>}
      />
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
