"use client";
/**
 * The bookshelf at the bottom right of every page of a company (docs/specs/shelf-everywhere.md), on a window wide enough
 * for it beside the page. It is only decoration: hidden from screen readers, never pressed, and simply not there when the
 * rules can't be loaded. It stays while someone moves between a company's pages, so the rules are asked for once. While
 * there are none each page asks again, because a person's own documents may have been read since. Another company starts it over, because the providers above it do.
 */
import { usePathname } from "next/navigation.js";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useSamplesAdded, useIsDemo } from "../providers/DemoProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { policiesOf } from "../wiki/wiki.ts";
import { OWN_COMPANY } from "./sections.ts";
import { shelfAsker } from "./shelf.ts";
import styles from "./shelf.module.scss";
import { ShelfDrawing } from "./ShelfDrawing.tsx";

/** The narrowest window any page has room for it in, as in the styles. With less, nothing is asked for. */
const ROOM = "(min-width: 75rem)";

export function Shelf({ tenant }: { tenant: string }) {
  const kb = useKbClient();
  const keep = useAskKeep();
  const pathname = usePathname();
  const company = useSyncExternalStore(keep.subscribe, () => keep.company, () => 0);
  /** In the demo, "Your company" has no books until its documents are added. */
  const added = useSamplesAdded();
  const bare = useIsDemo() && tenant === OWN_COMPANY && !added;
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
    if (bare) return;
    if (keep.shelf) setRules(keep.shelf);
    if (keep.shelf?.length) return;
    const room = matchMedia(ROOM);
    // Once for each page, whether it opens with room or gets it.
    const load = () => {
      if (!room.matches || keep.shelf?.length) return;
      room.removeEventListener("change", load);
      void ask();
    };
    room.addEventListener("change", load);
    load();
    return () => room.removeEventListener("change", load);
  }, [ask, keep, pathname, company, bare]);

  if (bare || !rules || rules.length === 0) return null;
  return (
    <div className={styles.shelf} aria-hidden data-shelf>
      <ShelfDrawing rules={rules} />
    </div>
  );
}
