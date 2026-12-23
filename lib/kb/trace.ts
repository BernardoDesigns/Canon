/**
 * What one eval run did with the rule each question's test names (docs/specs/s8-eval-question.md), so a search that missed
 * it can be told from an answer that did. Server only. Nothing here calls a model.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import type { EvalRun as SavedRun } from "../../engine/eval-run.ts";
import { type ExpectedCite, loadQuestionSet, type Question } from "../../engine/evals.ts";
import { ROOT } from "../../engine/paths.ts";
import { normalize } from "../../engine/text.ts";
import { inForce, loadWiki, type Page, splitClause } from "../../engine/wiki.ts";
import type { EvalRun, NeededRule } from "./types.ts";

const plain = (text: string) => normalize(text).toLowerCase();

/** The clauses that hold a test's quote: from its document, with its words. One each, which tests/kb/trace.test.ts holds to. */
export const clausesHolding = (clauses: readonly Page[], { source, quote }: ExpectedCite): Page[] =>
  clauses.filter((c) => (c.data.sources as string[]).some((s) => s.split("#")[0] === source) && plain(splitClause(c.body).quote ?? "").includes(plain(quote)));

/**
 * A company's run with its rules traced. `others` are its live runs: the ones before this one say how each question went earlier.
 * The rules are the ones today's tests name. A rule no clause holds any more counts as not in force, and a test that has changed
 * says so, so nothing is blamed for either. A test that changed only the rule it names can't be told apart: runs don't save it.
 */
export async function traceRun(tenant: string, run: SavedRun, others: readonly SavedRun[], root = ROOT): Promise<EvalRun> {
  if (run.tenant !== tenant) throw new Error(`A run of another company is in ${tenant}'s folder`);
  const file = path.join(root, "evals", tenant, "questions.yaml");
  const today = new Map<string, Question>(existsSync(file) ? (await loadQuestionSet(tenant, root)).questions.map((q) => [q.id, q]) : []);
  const clauses = (await loadWiki(tenant, root)).pages.filter((p) => p.data.type === "clause");
  const before = others.filter((o) => o.started < run.started).sort((a, b) => a.started.localeCompare(b.started));

  const results = run.results.map((r) => {
    const test = today.get(r.id);
    const { cites = [], cites_all_if_answered = false } = test?.expect ?? {};
    const changed = test?.question !== r.question || test.expect.outcome !== r.expected;
    const needs = cites.map((cite): NeededRule => {
      const [clause] = clausesHolding(clauses, cite);
      if (!clause) return { id: cite.source, title: cite.source, quote: cite.quote, in_force: false, found: false, quoted: false };
      return {
        id: clause.id,
        title: String(clause.data.title),
        quote: splitClause(clause.body).quote ?? cite.quote,
        in_force: inForce(clause, r.as_of),
        found: r.answer.context_ids.includes(clause.id),
        quoted: r.answer.citations.some((c) => c.clause_id === clause.id),
      };
    });
    const earlier = before.flatMap((o) => o.results.filter((p) => p.id === r.id && p.question === r.question).map((p) => p.pass));
    // The oldest runs saved each quote with one source and no list.
    const citations = r.answer.citations.map((c) => ({ ...c, sources: c.sources ?? [c.source] }));
    return { ...r, answer: { ...r.answer, citations }, trace: { needs, needs_all: cites_all_if_answered, changed, earlier } };
  });

  const named = new Set(results.flatMap((r) => [...r.answer.context_ids, ...r.answer.citations.map((c) => c.clause_id)]));
  return { ...run, results, clause_titles: Object.fromEntries(clauses.filter((c) => named.has(c.id)).map((c) => [c.id, String(c.data.title)])) };
}
