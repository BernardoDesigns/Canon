import { inForce, type Page } from "./wiki.ts";

/**
 * How compile reads a conflict. `contradiction`: both sources are current and can't both be right, and the one
 * to use when unsure. `superseded`: one looks out of date. `two-views`: both can be right, for different cases.
 * A reading only: it never closes the conflict or says which side is right.
 */
export const CONFLICT_KINDS = ["superseded", "contradiction", "two-views"] as const;
export type ConflictKind = (typeof CONFLICT_KINDS)[number];
export const isConflictKind = (v: unknown): v is ConflictKind => CONFLICT_KINDS.includes(v as ConflictKind);

/** A conflict page a human hasn't resolved yet, and the clauses or sources it is between. */
export interface OpenConflict {
  id: string;
  title: string;
  kind: ConflictKind;
  between: string[];
  /** The clause that quotes a person's answer and settles this. Left out when nobody has, or not yet on the day asked about. */
  settled_by?: string;
}

/**
 * One tenant's open conflicts on a day, from its wiki pages. Resolved ones are left out, and one that a person's answer
 * settles stays in: the documents still disagree. A kind lint refuses reads as a contradiction.
 */
export function openConflicts(pages: Page[], asOf: string): OpenConflict[] {
  const answerOn = (p: Page) => pages.find((c) => Array.isArray(p.data.settled_by) && p.data.settled_by.includes(c.id) && c.quote && inForce(c, asOf))?.id;
  return pages
    .filter((p) => p.data.type === "conflict" && p.data.resolution === "open")
    .map((p) => {
      const settled_by = answerOn(p);
      return {
        id: p.id,
        title: String(p.data.title),
        kind: isConflictKind(p.data.kind) ? p.data.kind : "contradiction",
        between: ((p.data.between as unknown[]) ?? []).map(String),
        ...(settled_by ? { settled_by } : {}),
      };
    });
}

/**
 * The open conflicts that at least one cited clause is part of, or settles. An answer that quotes a document and not the
 * person who settled it lists the conflict as unsettled, so it never claims a person's word it doesn't show.
 */
export function conflictsFor(citations: { clause_id: string }[], open: OpenConflict[]): OpenConflict[] {
  const cited = new Set(citations.map((c) => c.clause_id));
  return open.flatMap(({ settled_by, ...conflict }) => {
    if (settled_by && cited.has(settled_by)) return [{ ...conflict, settled_by }];
    return conflict.between.some((id) => cited.has(id)) ? [conflict] : [];
  });
}
