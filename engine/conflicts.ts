import type { Page } from "./wiki.ts";

/** A conflict page a human hasn't resolved yet, and the clauses or sources it is between. */
export interface OpenConflict {
  id: string;
  title: string;
  between: string[];
}

/** One tenant's open conflicts, from its wiki pages. Resolved ones are left out. */
export function openConflicts(pages: Page[]): OpenConflict[] {
  return pages
    .filter((p) => p.data.type === "conflict" && p.data.resolution === "open")
    .map((p) => ({ id: p.id, title: String(p.data.title), between: ((p.data.between as unknown[]) ?? []).map(String) }));
}

/** The open conflicts that at least one cited clause is part of. */
export function conflictsFor(citations: { clause_id: string }[], open: OpenConflict[]): OpenConflict[] {
  const cited = new Set(citations.map((c) => c.clause_id));
  return open.filter((conflict) => conflict.between.some((id) => cited.has(id)));
}
