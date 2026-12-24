/**
 * Why one question passed or failed (docs/specs/s8-eval-question.md): the verdict in words, one sentence, and everything
 * behind it in one fold.
 */
import { Link as CarbonLink, preview__IconIndicator as IconIndicator } from "@carbon/react";
import type { ReactNode, RefObject } from "react";
import { escalationReason, groundingText, longDate, modelWroteReason } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { Quotes } from "../answer/Quotes.tsx";
import { quoteName } from "../clause/clause.ts";
import { Fold } from "../fold/Fold.tsx";
import { Link } from "../shell/link.ts";
import type { Result } from "./evals.ts";
import styles from "./evals.module.scss";
import { objections } from "./objections.ts";
import { history, reasonFor, SENTENCES } from "./reasons.ts";

type Props = {
  result: Result;
  /** The titles of the rules the run read and quoted, by id. */
  titles?: Record<string, string>;
  /** Most of the run was asked about this day. */
  usual?: string;
  /** A newer run exists, so the test may have changed since. */
  older: boolean;
  /** The list this question is in. */
  back: string;
  title: RefObject<HTMLHeadingElement | null>;
};

export function Question({ result, titles, usual, older, back, title }: Props) {
  const { question, as_of, pass } = result;
  return (
    <>
      <CarbonLink as={Link} className={styles.way} href={back}>Every question</CarbonLink>
      <header className={styles.stack}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{question}</h1>
        {as_of !== usual && <p className={answer.asOf}>As of {longDate(as_of)}</p>}
      </header>
      <div className={styles.stack}>
        <IconIndicator className={`${answer.status} ${styles.wrong}`} kind={pass ? "succeeded" : "failed"} label={pass ? "Passed this test" : "Failed this test"} />
        <p className={styles.sentence}>{SENTENCES[reasonFor(result)]}</p>
      </div>
      <div className={styles.fold}>
        <Fold line="See the evidence">
          <Evidence result={result} titles={titles} older={older} />
        </Fold>
      </div>
      <p className={styles.quiet}>{history(result)}</p>
    </>
  );
}

function Evidence({ result, titles, older }: Pick<Props, "result" | "titles" | "older">) {
  const { answer: reply, as_of, trace } = result;
  const objected = objections(result);
  const { escalate, citations, grounding, usage } = reply;
  // Never asked, so the model read nothing.
  const read = grounding.attempts ? reply.context_ids : [];
  const needs = trace?.needs ?? [];
  // Not said of a rule the run could not have found.
  const missed = !trace?.changed && needs.some((rule) => rule.in_force) && !needs.some((rule) => rule.found);
  const said = escalate ? escalationReason(reply) : reply.answer;
  // A handoff the model chose has nothing to quote, so nothing was checked.
  const check = escalate && grounding.passed ? "No quotes to check" : `Quote check: ${groundingText(grounding).toLowerCase()}`;
  return (
    <div className={styles.evidence}>
      {objected.length > 0 && (
        <Part title="What the test objected to">
          <ul className={styles.read}>
            {objected.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </Part>
      )}
      {needs.length > 0 && (
        <Part title={`The rule${needs.length === 1 ? "" : "s"} it ${older || trace?.changed ? "needs today" : "needed"}`}>
          {needs.map(({ id, title, quote }) => (
            <figure key={id} className={answer.quote}>
              <figcaption className={answer.label}>{quoteName(id, { [id]: title })}</figcaption>
              <blockquote className={answer.quoteText}>{quote}</blockquote>
            </figure>
          ))}
        </Part>
      )}
      {said && (
        <Part title={!escalate ? "What Canon answered" : modelWroteReason(reply) ? "Why it handed off, in its own words" : "Why it handed off"}>
          <p className={answer.reading}>{said}</p>
        </Part>
      )}
      {citations.length > 0 && (
        <Part title="What it quoted">
          <Quotes citations={citations} asOf={as_of} conflicts={reply.conflicts ?? []} titles={titles} />
        </Part>
      )}
      {read.length > 0 ? (
        <Part title={`The ${read.length === 1 ? "one rule" : `${read.length} rules`} it read${missed ? " instead" : ""}`}>
          <ul className={styles.read}>
            {read.map((id) => <li key={id}>{quoteName(id, titles)}</li>)}
          </ul>
        </Part>
      ) : (
        <p className={answer.reading}>It read no rules.</p>
      )}
      <p className={styles.quiet}>
        {check}. {usage.input_tokens.toLocaleString("en-US")} tokens in, {usage.output_tokens.toLocaleString("en-US")} out. ${usage.cost_usd.toFixed(4)}.
      </p>
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={styles.stack}>
    <h2 className={styles.part}>{title}</h2>
    {children}
  </section>
);
