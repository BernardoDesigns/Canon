"use client";
/**
 * Where each quote on an answer opens, and which one the reader has just come back from
 * (docs/specs/s1b-clause-page.md). Opening a quote notes it and where the page was scrolled, above
 * the page. Only "Back to your answer" brings the focus and the place back: the menu moves nothing.
 */
import { useEffect, useState } from "react";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { clauseHref } from "./clause.ts";

export type QuoteLinks = {
  href: (clauseId: string) => string;
  /** The quote to bring the focus back to, and how far below the top of the screen it stood. */
  opened: { clause: string; top: number } | null;
  /** `top`: how far below the top of the screen the quote's name is. */
  onOpen: (clauseId: string, top: number) => void;
};

export function useQuoteLinks(company: string): QuoteLinks {
  const keep = useAskKeep();
  const [opened] = useState(() => (keep.opened?.back ? keep.opened : null));
  // Said once: later visits to the page start clean. The quotes below have taken what they need by now.
  useEffect(() => {
    keep.opened = null;
  }, [keep]);
  return {
    href: (clauseId) => clauseHref(company, clauseId),
    opened,
    onOpen: (clause, top) => void (keep.opened = { clause, top, back: false }),
  };
}
