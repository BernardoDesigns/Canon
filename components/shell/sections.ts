/**
 * The sections of a tenant's app (docs/plans/phase-2.md, section 4).
 * One list feeds the side nav, the routes and the empty states.
 */
import { Analytics, Book, Chat, DocumentMultiple_02, TaskApproved } from "@carbon/icons-react";
import { Conversation, DataInsights, Documentation, Library, ReviewChecklist } from "@carbon/pictograms-react";
import type { ComponentType } from "react";

export interface Section {
  id: "ask" | "wiki" | "documents" | "review" | "evals";
  label: string;
  icon: ComponentType<{ size?: number }>;
  pictogram: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** What the section will do, shown in its empty state until Phase 3 fills it. */
  description: string;
  /** Only in a person's own company: the demo companies take no documents. */
  ownOnly?: true;
}

/** The address of a person's own company, the same for everyone. The engine's OWN, which a browser can't import. */
export const OWN_COMPANY = "mine";

/** A company's name in the middle of a sentence. */
export const nameInside = ({ id, name }: { id: string; name: string }) => (id === OWN_COMPANY ? "your company" : name);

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
    id: "documents",
    label: "Documents",
    icon: DocumentMultiple_02,
    pictogram: Documentation,
    description: "Add the documents Canon answers from, and see what it got from each one.",
    ownOnly: true,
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

/** The sections a company has, in the order of the left nav. */
export const sectionsOf = (tenant: string) => SECTIONS.filter((s) => !s.ownOnly || tenant === OWN_COMPANY);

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
  return sectionsOf(tenant).find((s) => s.id === second)?.id ?? null;
}

/** Where switching to another company goes: the same section, or its first page when it has no such section. */
export function switchHref(tenant: string, section: Section["id"] | null): string {
  return sectionHref(tenant, sectionsOf(tenant).find((s) => s.id === section)?.id ?? DEFAULT_SECTION);
}
