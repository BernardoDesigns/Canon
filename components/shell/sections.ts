/**
 * The four sections of a tenant's app (docs/plans/phase-2.md, section 4).
 * One list feeds the side nav, the routes and the empty states.
 */
import { Analytics, Book, Chat, TaskApproved } from "@carbon/icons-react";
import { Conversation, DataInsights, Library, ReviewChecklist } from "@carbon/pictograms-react";
import type { ComponentType } from "react";

export interface Section {
  id: "ask" | "wiki" | "review" | "evals";
  label: string;
  icon: ComponentType<{ size?: number }>;
  pictogram: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** What the section will do, shown in its empty state until Phase 3 fills it. */
  description: string;
}

/** The address of a person's own company, the same for everyone. The engine's OWN, which a browser can't import. */
export const OWN_COMPANY = "mine";

export const SECTIONS: readonly Section[] = [
  {
    id: "ask",
    label: "Ask",
    icon: Chat,
    pictogram: Conversation,
    description: "Ask a question for any date and get an answer that cites the exact clauses in force then, or a clear handoff to a person.",
  },
  {
    id: "wiki",
    label: "Wiki",
    icon: Book,
    pictogram: Library,
    description: "Browse the rules in force policy by policy, search them, and open one to check its exact words.",
  },
  {
    id: "review",
    label: "Review",
    icon: TaskApproved,
    pictogram: ReviewChecklist,
    description: "See what the documents don't settle, why each question is open, and what the documents say about it.",
  },
  {
    id: "evals",
    label: "Evals",
    icon: Analytics,
    pictogram: DataInsights,
    description: "See how answers score against the test questions, run by run, including the check that no company sees another's data.",
  },
];

export const DEFAULT_SECTION: Section["id"] = "ask";

export function sectionHref(tenant: string, section: Section["id"]): string {
  return `/${encodeURIComponent(tenant)}/${section}`;
}

/** The way back from a clause opened on the Wiki. */
export const backToWiki = (tenant: string) => ({ label: "Back to the Wiki", href: sectionHref(tenant, "wiki") });

/** The section a pathname is in, or null. Only `/<tenant>/<section>...` counts. */
export function sectionFromPath(pathname: string | null, tenant: string): Section["id"] | null {
  if (!pathname) return null;
  const [first, second] = pathname.split("/").filter(Boolean);
  if (first !== encodeURIComponent(tenant)) return null;
  return SECTIONS.find((s) => s.id === second)?.id ?? null;
}
