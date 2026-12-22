"use client";
/**
 * Where each quote on an answer opens, and which one the reader has just come back from
 * (docs/specs/s1b-clause-page.md). Opening a quote notes it and where the page was scrolled, above
 * the page. Only "Back to your answer" brings the focus and the place back: the menu moves nothing.
 * From `PANEL_MIN` wide, a quote opens in a panel beside the answer instead (docs/specs/s1c-clause-panel.md),
 * and closing it puts the focus back on the quote that opened it.
 */
import { breakpoints } from "@carbon/layout";
import { useEffect, useState, useSyncExternalStore, type MouseEvent } from "react";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { clauseHref, nameOf, plainPress } from "./clause.ts";
import { holdPlace } from "./holdPlace.ts";

/** The room the panel needs: Carbon's lg breakpoint, 66rem, which the styles use too. With less, a quote opens the clause's page. */
export const PANEL_MIN = `(min-width: ${breakpoints.lg.width})`;

/** How long the quote is held in its place while the panel opens or closes: the slide, and a little over. */
const HOLD_MS = 600;

/** The clause in the panel: `clause`, `opener` and `top` are the quote that opened it and where it stood on the screen, which a swap to another clause keeps. */
export type Panel = { name: string; clause: string; opener: HTMLElement; top: number };

export type QuoteLinks = {
  href: (clauseId: string) => string;
  /** The quote to bring the focus back to, and how far below the top of the screen it stood. */
  opened: { clause: string; top: number } | null;
  /** Called as a quote's name is pressed. It opens the panel when there is room, and then the page does not follow. */
  onOpen: (clauseId: string, e: MouseEvent<HTMLElement>) => void;
  panel: {
    open: Panel | null;
    /** Shows another clause of the same company in the panel. */
    swap: (clauseId: string) => void;
    /** Closes it and puts the focus back on the quote that opened it. */
    close: () => void;
    /** Notes the place for "Back to your answer", for the link that opens the panel's clause as a page. */
    asPage: () => void;
  };
};

export function useQuoteLinks(company: string): QuoteLinks {
  const keep = useAskKeep();
  const [opened] = useState(() => (keep.opened?.back ? keep.opened : null));
  const [open, setOpen] = useState<Panel | null>(null);
  const outcome = useSyncExternalStore(keep.subscribe, () => keep.asked?.outcome, () => undefined);
  const putAway = useSyncExternalStore(keep.subscribe, () => keep.putAway, () => false);
  // Said once: later visits to the page start clean. The quotes below have taken what they need by now.
  useEffect(() => {
    keep.opened = null;
    keep.fromWiki = false;
  }, [keep]);
  const close = () => {
    setOpen(null);
    if (!open?.opener.isConnected) return;
    // Not scrolled to: the quote is held where it stood when it was pressed, while the answer widens back and the panel goes.
    open.opener.focus({ preventScroll: true });
    holdPlace(open.opener, open.top, HOLD_MS);
  };
  // A new question, or going back to the question, takes the answer, and the quote the panel was opened from, away.
  useEffect(() => {
    setOpen((now) => (now?.opener.isConnected ? now : null));
  }, [outcome, putAway]);
  // With less than the panel's room, it closes.
  useEffect(() => {
    if (!open) return;
    const wide = matchMedia(PANEL_MIN);
    const narrowed = () => wide.matches || close();
    wide.addEventListener("change", narrowed);
    return () => wide.removeEventListener("change", narrowed);
  }, [open]);
  return {
    href: (clauseId) => clauseHref(company, clauseId),
    opened,
    onOpen: (clause, e) => {
      const link = e.currentTarget;
      const top = link.getBoundingClientRect().top;
      if (plainPress(e) && matchMedia(PANEL_MIN).matches) {
        e.preventDefault();
        setOpen({ name: nameOf(clause), clause, opener: link, top });
        // The answer narrows and the quote stays under the reader's eye.
        holdPlace(link, top, HOLD_MS);
      } else keep.opened = { clause, top, back: false };
    },
    panel: {
      open,
      swap: (clauseId) => setOpen((now) => now && { ...now, name: nameOf(clauseId) }),
      close,
      asPage: () => {
        if (open) keep.opened = { clause: open.clause, top: open.top, back: false };
      },
    },
  };
}
