/**
 * What someone checking an answer needs to know about one clause
 * (docs/specs/s1a-clause-data.md), put together from one company's own wiki pages.
 * Pure and browser-safe, so the server and the fixture client build it the same way.
 */
import type { Answer, ClauseView, ClauseWording, IndexPage, OpenConflict } from "./types.ts";

type Clause = IndexPage & { quote: string; version: number; effective_from: string };

const isClause = (p: IndexPage): p is Clause => p.type === "clause" && Boolean(p.quote);
const versionless = (id: string) => id.split("@")[0];
const inForceOn = (c: Clause, day: string) => c.status !== "draft" && c.effective_from <= day && (!c.effective_to || day <= c.effective_to);

/**
 * The clause with its other wording: the source that disagrees if there is one, otherwise another version.
 * `today` (YYYY-MM-DD) decides what is in force. Null when these pages hold no such clause.
 */
export function clauseView(pages: IndexPage[], conflicts: OpenConflict[], id: string, today: string): ClauseView | null {
  const clauses = pages.filter(isClause);
  const clause = clauses.find((c) => c.id === id);
  if (!clause) return null;

  const titleOf = (pageId: string) => pages.find((p) => p.id === pageId)?.title ?? pageId;
  const wording = (c: Clause): ClauseWording => ({
    id: c.id,
    title: c.title,
    version: c.version,
    quote: c.quote,
    effective_from: c.effective_from,
    effective_to: c.effective_to ?? null,
    in_force: inForceOn(c, today),
    sources: [...new Set(c.sources.map((s) => s.split("#")[0]!))].map((path) => ({
      path,
      title: pages.find((p) => p.type === "source" && p.sources.includes(path))?.title ?? path,
    })),
  });

  // One it is a side of comes first, and of those one nobody has settled today. Then one it settles.
  const answerTo = (c?: OpenConflict) => clauses.find((a) => a.id === c?.settled_by && inForceOn(a, today));
  const sides = conflicts.filter((c) => c.between.includes(id));
  const conflict = sides.find((c) => !answerTo(c)) ?? sides[0] ?? conflicts.find((c) => c.settled_by === id);
  const disagrees = clauses.find((c) => c.id !== id && conflict?.between.includes(c.id));
  const version = disagrees ? undefined : otherVersion(clause, clauses, today);
  const other = disagrees ?? version;

  return {
    ...wording(clause),
    summary: (clause.summary ?? "").replace(/\[\[([^\]]+)\]\]/g, (_, link: string) => titleOf(link)),
    policy: clause.policy ? titleOf(clause.policy) : null,
    needs_review: clause.status === "needs-review" || clause.status === "draft",
    conflict: conflict?.title ?? null,
    conflict_kind: conflict?.kind ?? null,
    settled_by: answerTo(conflict)?.id ?? null,
    other: other ? { ...wording(other), relation: disagrees ? "disagrees" : other.version > clause.version ? "newer" : "older" } : null,
  };
}

/** For a version not in force, the one that is. For the one in force, the version before it. */
function otherVersion(clause: Clause, clauses: Clause[], today: string): Clause | undefined {
  const others = clauses
    .filter((c) => c.id !== clause.id && versionless(c.id) === versionless(clause.id))
    .sort((a, b) => b.version - a.version);
  const before = others.find((c) => c.version < clause.version);
  if (inForceOn(clause, today)) return before;
  return others.find((c) => inForceOn(c, today)) ?? before ?? others[0];
}

/** The wiki's own title for each clause an answer quotes, and for both sides of a conflict it settles, by clause id. */
export function clauseTitles(pages: IndexPage[], { citations, conflicts }: Pick<Answer, "citations" | "conflicts">): Record<string, string> {
  const named = new Set([...citations.map((c) => c.clause_id), ...conflicts.flatMap((c) => (c.settled_by ? c.between : []))]);
  return Object.fromEntries(pages.filter((p) => named.has(p.id)).map((p) => [p.id, p.title]));
}
