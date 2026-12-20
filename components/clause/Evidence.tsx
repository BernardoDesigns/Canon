/**
 * "The evidence" on the clause page (docs/specs/s1b-2-clause-comparison.md): the quote and, under it, the other
 * wording with what differs marked. With no other wording, the quote alone and a line saying nothing changed.
 */
import { Link as CarbonLink } from "@carbon/react";
import type { ClauseView } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { Link } from "../shell/link.ts";
import { clauseHref, datesOf } from "./clause.ts";
import { markRuns, wordingLabel } from "./compare.ts";
import styles from "./clause.module.scss";

type Wording = Pick<ClauseView, "quote" | "version" | "title" | "effective_from" | "effective_to" | "sources">;

function Quote({ label, wording, against, view, caption, children }: {
  label: string;
  wording: Wording;
  /** The other quote to mark this one against, when there is one. */
  against?: { quote: string; relation: NonNullable<ClauseView["other"]>["relation"] };
  view: ClauseView;
  caption: React.ReactNode;
  children?: React.ReactNode;
}) {
  const runs = against ? markRuns(wording.quote, against.quote, view.conflict, against.relation) : [{ text: wording.quote, marked: false }];
  return (
    <figure className={answer.quote}>
      <div className={answer.partHead}><span className={answer.label}>{label}</span></div>
      <blockquote className={answer.quoteText}>
        {runs.map((run, i) => (run.marked ? <mark key={i} className={styles.mark}>{run.text}</mark> : <span key={i}>{run.text}</span>))}
      </blockquote>
      <figcaption className={answer.source}>
        {caption}
        <span className={answer.age}>{datesOf(wording)}</span>
        {wording.sources.map(({ path }) => (
          <span key={path} className={`${answer.path} ${styles.path}`}>{path}</span>
        ))}
      </figcaption>
      {children}
    </figure>
  );
}

export function Evidence({ view, company }: { view: ClauseView; company: string }) {
  const { other } = view;
  const apart = other?.relation === "disagrees";
  return (
    <section className={styles.evidence}>
      <h2 className={answer.title}>The evidence</h2>
      <Quote
        label="Quoted from source"
        wording={view}
        view={view}
        against={other ? { quote: other.quote, relation: other.relation } : undefined}
        caption={<strong>{other && !apart ? `Version ${view.version}` : view.title}</strong>}
      >
        {!other && <p className={`${answer.asOf} ${styles.same}`}>No change since {longDate(view.effective_from)}</p>}
      </Quote>
      {other && (
        <Quote
          label={wordingLabel(other)}
          wording={other}
          view={view}
          against={{ quote: view.quote, relation: other.relation }}
          caption={<CarbonLink as={Link} href={clauseHref(company, other.id)}>{apart ? other.title : `Version ${other.version}`}</CarbonLink>}
        />
      )}
    </section>
  );
}
