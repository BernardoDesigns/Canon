"use client";
/**
 * The sources of an answer, inside its card (docs/specs/fold-away-sources.md): closed until someone opens them. The
 * line that opens them always says when sources disagree or a person settled it, so a shaky answer never looks solid.
 */
import { WarningAlt } from "@carbon/icons-react";
import type { TitledAnswer } from "../../lib/kb/types.ts";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import { Fold } from "../fold/Fold.tsx";
import { conflictMarkers, sourcesLine } from "./answer.ts";
import styles from "./answer.module.scss";
import { Quotes } from "./Quotes.tsx";

export function Sources({ answer, links, startsOpen = false }: { answer: TitledAnswer; links?: QuoteLinks; startsOpen?: boolean }) {
  const unsettled = Object.values(conflictMarkers(answer)).flat();
  // The panel beside the answer goes with the quote it was opened from, and the focus stays on the line.
  const closePanel = () => {
    if (!links?.panel.open) return false;
    links.panel.close();
    return true;
  };

  return (
    <div className={styles.sources}>
      {/* Back from a clause's page: the quote it was opened from is in here, so it is open and nothing moves. */}
      <Fold line={sourcesLine(answer)} icon={unsettled.length > 0 && <WarningAlt aria-hidden />} startsOpen={startsOpen || Boolean(links?.opened)} onClose={closePanel}>
        <div className={styles.opened}>
          {unsettled.map(({ id, title }) => <p key={id} className={styles.asOf}>{title}</p>)}
          <Quotes citations={answer.citations} asOf={answer.as_of} conflicts={answer.conflicts} titles={answer.clause_titles} links={links} />
        </div>
      </Fold>
    </div>
  );
}
