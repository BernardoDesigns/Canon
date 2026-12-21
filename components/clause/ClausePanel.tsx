"use client";
/**
 * The clause beside the answer (docs/specs/s1c-clause-panel.md): the same page the clause has of its own, in a panel on the
 * right under a header with Close and "Open as a page". It isn't modal, so the answer stays usable. The Ask page puts
 * `beside(links)` on its root, which narrows it while a clause is open, and this panel inside it. What is open, and what
 * closing does, is `links.panel`.
 */
import { Button, Link as CarbonLink } from "@carbon/react";
import { useEffect, useRef, useState } from "react";
import { Link } from "../shell/link.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { clausePath } from "./clause.ts";
import { ClausePage } from "./ClausePage.tsx";
import styles from "./clause.module.scss";
import type { QuoteLinks } from "./useQuoteLinks.ts";

/** The class that makes room for the panel. */
export const beside = ({ panel }: QuoteLinks) => `${styles.beside} ${panel.open ? styles.open : ""}`;

export function ClausePanel({ company, links }: { company: TenantOption; links: QuoteLinks }) {
  const { open, swap, close, asPage } = links.panel;
  // What was open stays while the panel slides out, for as long as the style says that takes: none with reduced motion.
  const [held, setHeld] = useState(open);
  const aside = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) {
      setHeld(open);
      return;
    }
    if (!aside.current) return;
    const timer = setTimeout(() => setHeld(null), parseFloat(getComputedStyle(aside.current).animationDuration) * 1000);
    return () => clearTimeout(timer);
  }, [open]);
  const shown = open ?? held;
  if (!shown) return null;
  return (
    <aside
      ref={aside}
      className={styles.panel}
      aria-label="Clause"
      data-clause-panel={open ? "open" : undefined}
      data-leaving={open ? undefined : ""}
      inert={!open}
      onKeyDown={(e) => e.key === "Escape" && !e.defaultPrevented && close()}
    >
      <div className={styles.bar}>
        <CarbonLink as={Link} href={clausePath(company.id, shown.name)} onClick={asPage}>
          Open as a page
        </CarbonLink>
        <Button kind="ghost" size="sm" onClick={close}>
          Close
        </Button>
      </div>
      <div className={styles.body}>
        <ClausePage key={shown.name} company={company} name={shown.name} panel={{ onSwap: swap }} />
      </div>
    </aside>
  );
}
