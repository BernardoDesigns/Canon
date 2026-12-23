/**
 * "The evidence" on the clause page (docs/specs/s1b-2-clause-comparison.md): the quote and, under it, the other
 * wording with what differs marked. With no other wording, the quote alone and a line saying nothing changed.
 */
import { Link as CarbonLink } from "@carbon/react";
import type { MouseEvent } from "react";
import type { ClauseView } from "../../lib/kb/types.ts";
import { longDate, quotedFrom } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { Link } from "../shell/link.ts";
import { clauseHref, datesOf, plainPress } from "./clause.ts";
import { markBoth, wordingLabel, type Run } from "./compare.ts";
import styles from "./clause.module.scss";

type Wording = Pick<ClauseView, "version" | "title" | "effective_from" | "effective_to" | "sources">;

/** One wording: its label, its quote in runs, its caption. With no other wording the caption has no dates, as the page says them. */
function Quote({ label, runs, wording, caption, dated = true, children }: {
  label: string;
  runs: Run[];
  wording: Wording;
  caption: React.ReactNode;
  dated?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <figure className={answer.quote}>
      <div className={answer.partHead}><span className={answer.label}>{label}</span></div>
      <blockquote className={answer.quoteText}>
        {runs.map((run, i) => (run.marked ? <mark key={i} className={styles.mark}>{run.text}</mark> : <span key={i}>{run.text}</span>))}
      </blockquote>
      <figcaption className={answer.source}>
        {caption}
        {dated && <span className={answer.age}>{datesOf(wording)}</span>}
        {wording.sources.map(({ path }) => (
          <span key={path} className={`${answer.path} ${styles.path}`}>{path}</span>
        ))}
      </figcaption>
      {children}
    </figure>
  );
}

/** A link to another clause's page. With `onSwap` it swaps the panel instead. */
export function ClauseLink({ company, id, onSwap, children, ...rest }: { company: string; id: string; onSwap?: (clauseId: string) => void; children: React.ReactNode; "aria-describedby"?: string }) {
  return (
    <CarbonLink
      as={Link}
      className={styles.link}
      href={clauseHref(company, id)}
      onClick={(e: MouseEvent<HTMLElement>) => {
        if (!onSwap || !plainPress(e)) return;
        e.preventDefault();
        onSwap(id);
      }}
      {...rest}
    >
      {children}
    </CarbonLink>
  );
}

/** With `onSwap`, the clause is in the panel: its title is the level-two heading, so this is level three, and the link to the other wording swaps the panel. */
export function Evidence({ view, company, onSwap }: { view: ClauseView; company: string; onSwap?: (clauseId: string) => void }) {
  const { other } = view;
  const Heading = onSwap ? "h3" : "h2";
  const apart = other?.relation === "disagrees";
  const [mine, theirs] = other ? markBoth(view.quote, other.quote, view.conflict, other.relation) : [[{ text: view.quote, marked: false }], []];
  return (
    <section className={styles.evidence}>
      <Heading className={answer.title}>The evidence</Heading>
      <Quote
        label={quotedFrom(view.sources[0]?.path)}
        runs={mine}
        wording={view}
        dated={Boolean(other)}
        caption={<strong>{apart ? view.title : `Version ${view.version}`}</strong>}
      >
        {!other && <p className={`${answer.asOf} ${styles.same}`}>No change since {longDate(view.effective_from)}</p>}
      </Quote>
      {other && (
        <Quote
          label={wordingLabel(other)}
          runs={theirs}
          wording={other}
          caption={
            <ClauseLink company={company} id={other.id} onSwap={onSwap}>
              {apart ? other.title : `Version ${other.version}`}
            </ClauseLink>
          }
        />
      )}
    </section>
  );
}
