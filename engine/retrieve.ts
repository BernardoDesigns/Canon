import MiniSearch from "minisearch";
import { questionAnswered } from "./answers.ts";
import { openConflicts, type OpenConflict } from "./conflicts.ts";
import { MAX_CONTEXT_TOKENS } from "./models/config.ts";
import type { ContextClause } from "./models/types.ts";
import { ROOT } from "./paths.ts";
import { assertTenant } from "./tenants.ts";
import { inForce, loadWiki, type Page } from "./wiki.ts";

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

/**
 * The search counts as weak when the top clause matches fewer than this share of
 * the question's meaningful words. Then retrieval also pulls in the rest of the
 * best-matching policy (see `retrieve`).
 */
export const WEAK_MATCH_SHARE = 1 / 3;

/** The question's meaningful words, split and filtered the way the search index sees them. */
export function questionTerms(question: string): string[] {
  const tokenize = MiniSearch.getDefault("tokenize") as (text: string) => string[];
  return [...new Set(tokenize(question).map(processTerm).filter((t): t is string => !!t))];
}

export interface Retrieved {
  context: ContextClause[];
  contextTokens: number;
  considered: number; // clauses in force on as_of
  /** Share of the question's words the top clause matched (0 when nothing matched). */
  topMatchShare: number;
  /** The policy whose clauses were pulled in because the search was weak, or null. */
  expandedPolicy: string | null;
  /** Every open conflict in this tenant's wiki. Not added to the prompt. */
  openConflicts: OpenConflict[];
}

/**
 * Finds the clauses most relevant to a question among those in force on `asOf`,
 * and keeps within the clause and token caps. A clause in an open conflict goes in with the
 * other side, or not at all: when both don't fit, the next hit gets the space. A clause whose
 * conflicts a person's answer settles is never picked: the answer goes in where it would have.
 *
 * When the search is weak (the top clause matches under WEAK_MATCH_SHARE of the
 * question's words), casual wording has usually missed the clause that answers it.
 * Then the policies themselves are searched as whole documents, and the best one's
 * in-force clauses go in right after the top clause, in the order the policy lists
 * them. Same caps either way: the expansion replaces weak hits, it never grows the prompt.
 *
 * `onSearch` hears how many clauses are searched, before the search.
 */
export async function retrieve(tenant: string, question: string, asOf: string, root = ROOT, maxClauses = 8, onSearch: (considered: number) => void = () => {}): Promise<Retrieved> {
  assertTenant(tenant, root);
  if (!DATE.test(asOf)) throw new Error(`as_of must be YYYY-MM-DD, got ${asOf}`);
  const { pages } = await loadWiki(tenant, root);
  const titles = new Map(pages.map((p) => [p.id, String(p.data.title)]));
  const open = openConflicts(pages, asOf);
  // A settled conflict leaves no mark: the person's answer is quoted alone.
  const conflictOf = new Map(open.filter((c) => !c.settled_by).flatMap((c) => c.between.map((id) => [id, c.id] as const)));
  const live = pages.filter((p) => p.data.type === "clause" && p.quote && inForce(p, asOf));
  onSearch(live.length);
  const asked = new Map(await Promise.all(live.map(async (p) => [p.id, await questionAnswered(String((p.data.sources as unknown[])[0]), root)] as const)));
  const toContext = (p: Page): ContextClause => ({
    id: p.id,
    title: String(p.data.title),
    quote: p.quote!,
    ...citeSources((p.data.sources as unknown[]).map(String), asOf),
    effective_from: String(p.data.effective_from),
    effective_to: p.data.effective_to == null ? null : String(p.data.effective_to),
    ...(conflictOf.has(p.id) ? { conflict: conflictOf.get(p.id)! } : {}),
    ...(asked.get(p.id) ? { answers_question: asked.get(p.id)! } : {}),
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
  /**
   * The clauses a hit brings with it: itself, and every clause it openly disagrees with. An answer a person gave goes
   * first, or alone when it settles every conflict the clause is in.
   */
  const together = (p: Page, seen = new Set<string>()): Page[] => {
    if (seen.has(p.id)) return [];
    seen.add(p.id);
    const mine = open.filter((c) => c.between.includes(p.id));
    const answers = mine.flatMap((c) => (c.settled_by ? [c.settled_by] : []));
    const quoted = answers.flatMap((id) => together(byId.get(id)!, seen));
    if (answers.length && answers.length === mine.length) return quoted;
    const others = mine.filter((c) => !c.settled_by).flatMap((c) => c.between.filter((id) => byId.has(id)));
    return [...quoted, p, ...others.flatMap((id) => together(byId.get(id)!, seen))];
  };
  /** Adds a hit and what comes with it, all or nothing: one side of a conflict never goes in without the other. */
  const add = (p: Page): void => {
    const fresh = together(p).filter((x) => !picked.some((c) => c.id === x.id)).map(toContext);
    const size = fresh.reduce((n, c) => n + estimateTokens(JSON.stringify(c)), 0);
    if (picked.length + fresh.length > maxClauses || tokens + size > MAX_CONTEXT_TOKENS) return;
    picked.push(...fresh);
    tokens += size;
  };

  const hits = search.search(question);
  const terms = questionTerms(question);
  const topMatchShare = hits.length && terms.length ? new Set(hits[0]!.queryTerms).size / terms.length : 0;
  let expandedPolicy: string | null = null;
  if (hits.length && topMatchShare < WEAK_MATCH_SHARE) {
    expandedPolicy = bestPolicy(pages, live, question);
    if (expandedPolicy) {
      add(byId.get(hits[0]!.id as string)!);
      const listed = ((pages.find((p) => p.id === expandedPolicy)!.data.clauses as string[]) ?? []).filter((id) => byId.has(id));
      for (const id of listed) add(byId.get(id)!);
    }
  }
  for (const hit of hits) add(byId.get(hit.id as string)!);
  return { context: picked, contextTokens: tokens, considered: live.length, topMatchShare, expandedPolicy, openConflicts: open };
}

/**
 * Searches policies as whole documents (title, the policy page's own summary, and the
 * titles, quotes and summaries of its in-force clauses) and returns the best match.
 * A question can miss every single clause and still clearly be about one policy.
 */
function bestPolicy(pages: Page[], live: Page[], question: string): string | null {
  const docs = pages
    .filter((p) => p.data.type === "policy")
    .map((p) => ({
      id: p.id,
      title: String(p.data.title),
      summary: p.body.split(/^## /m)[0]!,
      clauses: live.filter((c) => c.data.policy === p.id).map((c) => `${c.data.title} ${c.quote} ${c.summary}`).join(" "),
    }))
    .filter((d) => d.clauses);
  const search = new MiniSearch({ fields: ["title", "summary", "clauses"], storeFields: ["id"], processTerm, searchOptions: { boost: { title: 2 }, prefix: true, fuzzy: 0.2, combineWith: "OR" } });
  search.addAll(docs);
  return (search.search(question)[0]?.id as string | undefined) ?? null;
}
