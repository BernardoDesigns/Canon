"use client";
/**
 * The bookshelf that holds the space beside the question, on a window wide enough for both. It is only decoration: hidden
 * from screen readers, never pressed, and simply not there when the rules can't be loaded.
 */
import { breakpoints } from "@carbon/layout";
import { useEffect, useState } from "react";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { policiesOf } from "../wiki/wiki.ts";
import { shelfOf } from "./shelf.ts";
import styles from "./shelf.module.scss";

/** Carbon's xlg breakpoint, 82rem, which the styles use too. With less, the question fills the page and nothing is asked for. */
const ROOM = `(min-width: ${breakpoints.xlg.width})`;

export function Shelf() {
  const kb = useKbClient();
  const keep = useAskKeep();
  const [rules, setRules] = useState(keep.shelf);
  useEffect(() => {
    if (keep.shelf) return;
    const room = matchMedia(ROOM);
    let left = false;
    let asked = false;
    const load = () => {
      if (asked || !room.matches) return;
      asked = true;
      void kb.wiki().catch(() => null).then((reply) => {
        if (!reply?.ok || !Array.isArray(reply.data)) return;
        keep.shelf = policiesOf(reply.data).map((policy) => policy.rules.length);
        if (!left) setRules(keep.shelf);
      });
    };
    load();
    room.addEventListener("change", load);
    return () => {
      left = true;
      room.removeEventListener("change", load);
    };
  }, [kb, keep]);

  const shelf = rules && shelfOf(rules);
  if (!shelf) return null;
  return (
    <div className={styles.shelf} aria-hidden data-shelf>
      <svg viewBox={`0 0 ${shelf.width} ${shelf.height}`} preserveAspectRatio="xMaxYMax meet" focusable="false">
        {shelf.books.map(({ x, width, height, lines, lean }, i) => (
          <g key={i} transform={`translate(${x} ${shelf.height}) rotate(${-lean})`}>
            <rect y={-height} width={width} height={height} />
            {Array.from({ length: lines }, (_, line) => (
              <path key={line} d={`M10 ${28 + 12 * line - height}H${width - 10}`} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
