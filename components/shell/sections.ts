/**
 * The four sections of a tenant's app (docs/plans/phase-2.md, section 4).
 * One list feeds the side nav, the routes and the empty states.
 */
import { Analytics, Book, Chat, TaskApproved } from "@carbon/icons-react";
import { Conversation, DataInsights, Library, ReviewChecklist } from "@carbon/pictograms-react";
import type { ComponentType } from "react";

export interface Section {
  id: "wiki" | "ask" | "review" | "evals";
  label: string;
  icon: ComponentType<{ size?: number }>;
  pictogram: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** What the section will do, shown in its empty state until Phase 3 fills it. */
  description: string;
}

export const SECTIONS: readonly Section[] = [
  {
    id: "wiki",
    label: "Wiki",
    icon: Book,
    pictogram: Library,
    description: "Browse the compiled knowledge base: policies, clause versions, sources and conflicts, each traced back to its document.",
  },
  {
    id: "ask",
    label: "Ask",
    icon: Chat,
    pictogram: Conversation,
    description: "Ask a question for any date and get an answer that cites the exact clauses in force then, or a clear handoff to a person.",
  },
  {
    id: "review",
    label: "Review",
    icon: TaskApproved,
    pictogram: ReviewChecklist,
    description: "Approve, reject or override compiled pages, and settle conflicts between sources. Every decision is kept.",
  },
  {
    id: "evals",
    label: "Evals",
    icon: Analytics,
    pictogram: DataInsights,
    description: "See how answers score against the test questions, run by run, including the check that no company sees another's data.",
  },
];

export const DEFAULT_SECTION: Section["id"] = "wiki";

export function sectionHref(tenant: string, section: Section["id"]): string {
  return `/${encodeURIComponent(tenant)}/${section}`;
}

/** The section a pathname is in, or null. Only `/<tenant>/<section>...` counts. */
export function sectionFromPath(pathname: string | null, tenant: string): Section["id"] | null {
  if (!pathname) return null;
  const [first, second] = pathname.split("/").filter(Boolean);
  if (first !== encodeURIComponent(tenant)) return null;
  return SECTIONS.find((s) => s.id === second)?.id ?? null;
}
