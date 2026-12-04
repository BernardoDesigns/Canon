"use client";
/**
 * The clauses an answer rests on, in the engine's order, each quoted character
 * for character. Every quote looks the same, conflicting or not: the tag names
 * the conflicts a quote is in and nothing says which side is right.
 */
import { WarningAlt } from "@carbon/icons-react";
import { preview__IconIndicator as IconIndicator, Tag } from "@carbon/react";
import type { Answer, OpenConflict } from "../../lib/kb/types.ts";
import { clauseName, conflictNames, policyAge } from "./answer.ts";
import styles from "./answer.module.scss";

type Props = { citations: Answer["citations"]; asOf: string; conflicts: readonly OpenConflict[] };

export function Quotes({ citations, asOf, conflicts }: Props) {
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
                <span>{clauseName(clause_id)}</span>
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
