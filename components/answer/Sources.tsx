"use client";
/**
 * The sources of an answer, inside its card (docs/specs/fold-away-sources.md): closed until someone opens them. The
 * line that opens them always says when sources disagree or a person settled it, so a shaky answer never looks solid.
 */
import { ChevronDown, WarningAlt } from "@carbon/icons-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { TitledAnswer } from "../../lib/kb/types.ts";
import type { QuoteLinks } from "../clause/useQuoteLinks.ts";
import { conflictMarkers, sourcesLine } from "./answer.ts";
import styles from "./answer.module.scss";
import { Quotes } from "./Quotes.tsx";

export function Sources({ answer, links }: { answer: TitledAnswer; links?: QuoteLinks }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLDivElement>(null);
  // Back from a clause's page: the quote it was opened from is in here, so it is open and nothing moves.
  const [open, setOpen] = useState(Boolean(links?.opened));
  // Still on the page while it closes.
  const [shown, setShown] = useState(open);
  const from = useRef<number | null>(null);
  const unsettled = Object.values(conflictMarkers(answer)).flat();

  const press = () => {
    from.current = fold.current!.offsetHeight;
    setOpen(!open);
    setShown(true);
    // The panel beside the answer goes with the quote it was opened from, and the focus stays on the line.
    if (open && links?.panel.open) {
      links.panel.close();
      button.current!.focus({ preventScroll: true });
    }
  };

  useLayoutEffect(() => {
    const el = fold.current!;
    if (from.current === null) return;
    // The styles hold the time and the curve, and take both away with reduced motion.
    const { transitionDuration, transitionTimingFunction: easing } = getComputedStyle(el);
    const duration = parseFloat(transitionDuration) * 1000;
    const height = (px: number) => ({ blockSize: `${px}px` });
    const grow = el.animate([height(from.current), height(open ? el.scrollHeight : 0)], { duration, easing });
    from.current = null;
    const away = { opacity: 0, transform: "translateY(var(--canon-space-control-gap))" };
    const here = { opacity: 1, transform: "none" };
    // Opening, the quotes come one after the other, a quarter of the time apart. Closing, they go together.
    const quotes = [...el.querySelectorAll("li")].map((quote, i) =>
      quote.animate(open ? [away, here] : [here, away], { duration, easing, delay: open ? (i * duration) / 4 : 0, fill: "both" }),
    );
    grow.onfinish = () => open || setShown(false);
    return () => [grow, ...quotes].forEach((motion) => motion.cancel());
  }, [open]);

  return (
    <div className={styles.sources}>
      <button ref={button} type="button" className={styles.line} aria-expanded={open} aria-controls={id} onClick={press}>
        {unsettled.length > 0 && <WarningAlt aria-hidden />}
        <span>{sourcesLine(answer)}</span>
        <ChevronDown aria-hidden className={styles.turn} />
      </button>
      <div ref={fold} id={id} className={styles.fold} hidden={!shown}>
        <div className={styles.opened}>
          {unsettled.map(({ id: conflict, title }) => <p key={conflict} className={styles.asOf}>{title}</p>)}
          <Quotes citations={answer.citations} asOf={answer.as_of} conflicts={answer.conflicts} titles={answer.clause_titles} links={links} />
        </div>
      </div>
    </div>
  );
}
