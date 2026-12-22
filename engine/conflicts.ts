import type { Page } from "./wiki.ts";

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
}

/** One tenant's open conflicts, from its wiki pages. Resolved ones are left out. A kind lint refuses reads as a contradiction. */
export function openConflicts(pages: Page[]): OpenConflict[] {
  return pages
    .filter((p) => p.data.type === "conflict" && p.data.resolution === "open")
    .map((p) => ({ id: p.id, title: String(p.data.title), kind: isConflictKind(p.data.kind) ? p.data.kind : "contradiction", between: ((p.data.between as unknown[]) ?? []).map(String) }));
}

/** The open conflicts that at least one cited clause is part of. */
export function conflictsFor(citations: { clause_id: string }[], open: OpenConflict[]): OpenConflict[] {
  const cited = new Set(citations.map((c) => c.clause_id));
  return open.filter((conflict) => conflict.between.some((id) => cited.has(id)));
}
