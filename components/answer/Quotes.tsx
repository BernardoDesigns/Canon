"use client";
/**
 * The clauses an answer rests on, in the engine's order, each quoted character
 * for character. Every quote looks the same, conflicting or not: the tag names
 * the conflicts a quote is in and nothing says which side is right.
 */
import { WarningAlt } from "@carbon/icons-react";
import { preview__IconIndicator as IconIndicator, Link as CarbonLink, Tag } from "@carbon/react";
import { useEffect, useRef, type MouseEvent } from "react";
import type { Answer, OpenConflict } from "../../lib/kb/types.ts";
import { quoteName } from "../clause/clause.ts";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import { Link } from "../shell/link.ts";
import { conflictNames, policyAge } from "./answer.ts";
import styles from "./answer.module.scss";

/** How long the page above an answer may take to fill in while the quote that was opened is held in its place. */
const SETTLES_MS = 1500;

type Props = {
  citations: Answer["citations"];
  asOf: string;
  conflicts: readonly OpenConflict[];
  /** The wiki's title for each clause, by id. */
  titles?: Record<string, string>;
  /** With these, each quote's name is a link to its clause's page. */
  links?: QuoteLinks;
};

export function Quotes({ citations, asOf, conflicts, titles, links }: Props) {
  const back = useRef<HTMLAnchorElement>(null);
  // Back from the clause page: the quote that was opened has the focus, and the page is as it was left.
  useEffect(() => {
    const link = back.current;
    const was = links?.opened;
    if (!link || !was) return;
    link.focus({ preventScroll: true });
    // The quote goes back to where it stood on the screen, and again as what is above it fills in, until the reader scrolls.
    const place = () => window.scrollBy(0, link.getBoundingClientRect().top - was.top);
    place();
    const watch = new ResizeObserver(place);
    watch.observe(document.body);
    const stop = new AbortController();
    for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) window.addEventListener(type, () => stop.abort(), { signal: stop.signal, passive: true });
    const timer = setTimeout(() => stop.abort(), SETTLES_MS);
    stop.signal.addEventListener("abort", () => (watch.disconnect(), clearTimeout(timer)));
    return () => stop.abort();
  }, []);
  return (
    <ol className={styles.quotes} aria-label="Quotes">
      {citations.map(({ clause_id, quote, source, effective_from }, i) => {
        const age = policyAge(effective_from, asOf);
        const names = conflictNames(clause_id, conflicts);
        return (
          <li key={i}>
            <figure className={styles.quote}>
              <div className={styles.partHead}>
                <span className={styles.label}>{i + 1}. Quoted from source</span>
                {names.length > 0 && (
                  <Tag className={styles.conflictTag} type="outline" renderIcon={WarningAlt}>
                    Conflicting: {names.join(", ")}
                  </Tag>
                )}
              </div>
              <blockquote className={styles.quoteText}>{quote}</blockquote>
              <figcaption className={styles.source}>
                {links ? (
                  <CarbonLink
                    as={Link}
                    ref={links.opened?.clause === clause_id ? back : undefined}
                    href={links.href(clause_id)}
                    onClick={(e: MouseEvent) => links.onOpen(clause_id, (e.currentTarget as Element).getBoundingClientRect().top)}
                  >
                    {quoteName(clause_id, titles)}
                  </CarbonLink>
                ) : (
                  <span>{quoteName(clause_id, titles)}</span>
                )}
                {age.old ? (
                  <IconIndicator className={`${styles.status} ${styles.oldAge}`} kind="caution-minor" label={age.text} />
                ) : (
                  <span className={styles.age}>{age.text}</span>
                )}
                <span className={styles.path}>{source}</span>
              </figcaption>
            </figure>
          </li>
        );
      })}
    </ol>
  );
}
