"use client";
/**
 * Holds the Ask page's question and reply above the page (docs/specs/s4b-3-leaving.md), in the layout
 * that stays while someone moves between a company's pages. One for each company: switching starts it
 * over, and what comes back for the old one is never shown under the new one. Like the data client,
 * there is no default: the live Ask page without one throws.
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import { createKeep, type AskKeep } from "../ask/askKeep.ts";

const AskKeepContext = createContext<AskKeep | null>(null);

function Holder({ children }: { children: ReactNode }) {
  const [keep] = useState(createKeep);
  return <AskKeepContext.Provider value={keep}>{children}</AskKeepContext.Provider>;
}

export function AskKeepProvider({ company, children }: { company: string; children: ReactNode }) {
  return <Holder key={company}>{children}</Holder>;
}

export function useAskKeep(): AskKeep {
  const keep = useContext(AskKeepContext);
  if (!keep) throw new Error("useAskKeep: no AskKeepProvider above this component");
  return keep;
}
