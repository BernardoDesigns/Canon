import MiniSearch from "minisearch";
import { MAX_CONTEXT_TOKENS } from "./models/config.ts";
import type { ContextClause } from "./models/types.ts";
import { ROOT } from "./paths.ts";
import { assertTenant } from "./tenants.ts";
import { loadWiki, type Page } from "./wiki.ts";

/** Rough token count for budgeting context: about 4 characters per token. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Words too common to help ranking. Kept short and generic, not tuned to the demo data. */
const STOPWORDS = new Set(
  ("a an and are as at be by can could do does for from get got have how i if in into is it its me my of on or our per so than that the their them then there these they this to up us was we what when where which who will with would you your year years day days time").split(" "),
);
const processTerm = (term: string) => {
  const t = term.toLowerCase();
  return STOPWORDS.has(t) ? null : t;
};

/** In force on a date: inside its effective range and not a draft. A superseded clause is in force for dates before its replacement. */
export function inForce(clause: Page, asOf: string): boolean {
  const from = String(clause.data.effective_from);
  const to = clause.data.effective_to == null ? null : String(clause.data.effective_to);
  return clause.data.status !== "draft" && from <= asOf && (to === null || to >= asOf);
}

/** The drop date in a raw path (`raw/<tenant>/YYYY-MM-DD/file`), or "" when there isn't one. */
const dropDate = (rawPath: string) => rawPath.split("/")[2]?.match(DATE)?.[0] ?? "";

/**
 * Picks which of a clause's sources a citation reports: the newest drop dated on or
 * before `asOf`. When every drop is newer than `asOf` (the clause was in force before
 * we received any copy of it), the earliest drop. Returns the full list too, oldest first.
 */
export function citeSources(sources: string[], asOf: string): { source: string; sources: string[] } {
  const all = [...new Set(sources.map((s) => s.split("#")[0]!))].sort((a, b) => dropDate(a).localeCompare(dropDate(b)) || a.localeCompare(b));
  if (!all.length) throw new Error("A clause must list at least one source");
  const onOrBefore = all.filter((s) => dropDate(s) <= asOf);
  return { source: onOrBefore.at(-1) ?? all[0]!, sources: all };
}

export interface Retrieved {
  context: ContextClause[];
  contextTokens: number;
  considered: number; // clauses in force on as_of
}

/**
 * Finds the clauses most relevant to a question among those in force on `asOf`,
 * adds the other side of any conflict, and stops at the context token cap.
 */
export async function retrieve(tenant: string, question: string, asOf: string, root = ROOT, maxClauses = 8): Promise<Retrieved> {
  assertTenant(tenant, root);
  if (!DATE.test(asOf)) throw new Error(`as_of must be YYYY-MM-DD, got ${asOf}`);
  const { pages } = await loadWiki(tenant, root);
  const titles = new Map(pages.map((p) => [p.id, String(p.data.title)]));
  const conflictOf = new Map<string, string>();
  for (const p of pages.filter((p) => p.data.type === "conflict" && p.data.resolution === "open")) {
    for (const id of (p.data.between as string[]) ?? []) conflictOf.set(id, p.id);
  }
  const live = pages.filter((p) => p.data.type === "clause" && p.quote && inForce(p, asOf));
  const toContext = (p: Page): ContextClause => ({
    id: p.id,
    title: String(p.data.title),
    quote: p.quote!,
    ...citeSources((p.data.sources as unknown[]).map(String), asOf),
    effective_from: String(p.data.effective_from),
    effective_to: p.data.effective_to == null ? null : String(p.data.effective_to),
    ...(conflictOf.has(p.id) ? { conflict: conflictOf.get(p.id)! } : {}),
  });

  const search = new MiniSearch({
    fields: ["title", "quote", "summary", "policy"],
    storeFields: ["id"],
    processTerm,
    searchOptions: { boost: { title: 2, quote: 1.5 }, prefix: true, fuzzy: 0.2, combineWith: "OR" },
  });
  search.addAll(live.map((p) => ({ id: p.id, title: String(p.data.title), quote: p.quote, summary: p.summary, policy: titles.get(String(p.data.policy)) ?? "" })));

  const byId = new Map(live.map((p) => [p.id, p]));
  const picked: ContextClause[] = [];
  let tokens = 0;
  const add = (p: Page): boolean => {
    if (picked.some((c) => c.id === p.id)) return true;
    const c = toContext(p);
    const t = estimateTokens(JSON.stringify(c));
    if (tokens + t > MAX_CONTEXT_TOKENS || picked.length >= maxClauses) return false;
    picked.push(c);
    tokens += t;
    return true;
  };
  for (const hit of search.search(question)) {
    const p = byId.get(hit.id as string)!;
    if (!add(p)) break;
    const conflict = conflictOf.get(p.id);
    if (conflict) {
      for (const [other, k] of conflictOf) if (k === conflict && other !== p.id && byId.has(other)) add(byId.get(other)!);
    }
  }
  return { context: picked, contextTokens: tokens, considered: live.length };
}
