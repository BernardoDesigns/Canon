"use client";
/**
 * The bookshelf at the bottom right of every page of a company (docs/specs/shelf-everywhere.md), on a window wide enough
 * for it beside the page. It is only decoration: hidden from screen readers, never pressed, and simply not there when the
 * rules can't be loaded. It stays while someone moves between a company's pages, so the rules are asked for once. Another
 * company starts it over, because the providers above it do.
 */
import { usePathname } from "next/navigation.js";
import { useEffect, useState } from "react";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { policiesOf } from "../wiki/wiki.ts";
import { shelfAsker, shelfOf } from "./shelf.ts";
import styles from "./shelf.module.scss";

/** The narrowest window any page has room for it in, as in the styles. With less, nothing is asked for. */
const ROOM = "(min-width: 75rem)";

export function Shelf() {
  const kb = useKbClient();
  const keep = useAskKeep();
  const pathname = usePathname();
  const [rules, setRules] = useState(keep.shelf);
  const [ask] = useState(() =>
    shelfAsker(
      async () => {
        const reply = await kb.wiki();
        return reply.ok && Array.isArray(reply.data) ? policiesOf(reply.data).map((policy) => policy.rules.length) : null;
      },
      (found) => {
        keep.shelf = found;
        setRules(found);
      },
    ),
  );
  useEffect(() => {
    if (keep.shelf) return;
    const room = matchMedia(ROOM);
    // Once for each page, whether it opens with room or gets it.
    const load = () => {
      if (!room.matches || keep.shelf) return;
      room.removeEventListener("change", load);
      void ask();
    };
    room.addEventListener("change", load);
    load();
    return () => room.removeEventListener("change", load);
  }, [ask, keep, pathname]);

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
