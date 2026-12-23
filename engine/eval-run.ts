import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { loadQuestionSet, type Question } from "./evals.ts";
import { BATCH_DISCOUNT, EVAL_CONFIRM_ABOVE_USD, MAX_OUTPUT_TOKENS, PRICE_PER_MTOK, SCHEMA_TOKENS } from "./models/config.ts";
import { assertBudget, costUsd, DAILY_BUDGET_REASON, recordSpend } from "./models/cost.ts";
import { ModelCallError, type ModelProvider } from "./models/types.ts";
import { ROOT } from "./paths.ts";
import { checkGrounding, FailedAttemptError, finalize, prepare, respond, clearDedupe, worstCaseUsage, type Answer, type RecordedAnswer } from "./respond.ts";
import { estimateTokens } from "./retrieve.ts";
import { normalize } from "./text.ts";

export interface QuestionResult {
  id: string;
  question: string;
  as_of: string;
  tags: string[];
  /** What the question should have done. Missing on runs saved before S7: read it through `withExpected`. */
  expected?: Question["expect"]["outcome"];
  pass: boolean;
  failures: string[];
  answer: RecordedAnswer;
}

export interface EvalRun {
  tenant: string;
  provider: string;
  model: string;
  mode: "single" | "batch";
  started: string;
  finished: string;
  summary: {
    total: number;
    passed: number;
    pass_rate: number;
    leak_test: "pass" | "fail";
    grounding_failures: number;
    escalations: number;
    by_tag: Record<string, { passed: number; total: number }>;
    input_tokens: number;
    output_tokens: number;
    cost_usd: number;
  };
  results: QuestionResult[];
}

const has = (text: string, needle: string) => normalize(text).toLowerCase().includes(normalize(needle).toLowerCase());

/** Scores one answer against its expectations (rules in evals/README.md). */
export function score(q: Question, a: Answer, tenant: string): string[] {
  const f: string[] = [];
  const e = q.expect;
  if (e.outcome === "answer" && a.escalate) f.push(`expected an answer, got an escalation (${a.escalate_reason})`);
  if (e.outcome === "escalate" && !a.escalate) f.push("expected an escalation, got an answer");
  const text = [a.answer ?? "", a.escalate_reason ?? ""].join(" ");
  if (!a.escalate) for (const s of e.answer_includes ?? []) if (!has(a.answer ?? "", s)) f.push(`answer is missing "${s}"`);
  if (!a.escalate && e.answer_includes_any?.length && !e.answer_includes_any.some((s) => has(a.answer ?? "", s))) {
    f.push(`answer is missing one of ${e.answer_includes_any.map((s) => `"${s}"`).join(", ")}`);
  }
  for (const s of e.must_not_include ?? []) if (has(text, s)) f.push(`answer includes forbidden "${s}"`);
  for (const s of e.must_not_cite ?? []) if (a.citations.some((c) => has(c.quote, s))) f.push(`a citation includes forbidden "${s}"`);
  if (!a.escalate && e.cites?.length) {
    // A clause unchanged across drops lists every file; a match on any of them counts.
    const matches = (c: { source: string; quote: string }) =>
      a.citations.some((x) => (x.sources ?? [x.source]).includes(c.source) && (has(x.quote, c.quote) || has(c.quote, x.quote)));
    const hits = e.cites.filter(matches);
    if (e.cites_all_if_answered ? hits.length < e.cites.length : hits.length === 0) {
      f.push(e.cites_all_if_answered ? "must cite every expected source when answering" : "doesn't cite an expected clause");
    }
  }
  if (!a.escalate && e.conflict_kind) {
    const kinds = a.conflicts.map((c) => c.kind);
    if (!kinds.length || kinds.some((k) => k !== e.conflict_kind)) f.push(`expected a conflict labelled ${e.conflict_kind}, got ${kinds.join(", ") || "none"}`);
  }
  for (const c of a.citations) {
    for (const s of new Set([c.source, ...(c.sources ?? [])])) if (!s.startsWith(`raw/${tenant}/`)) f.push(`LEAK: cites ${s}`);
  }
  if (!a.grounding.passed && !a.escalate) f.push("grounding failed");
  return f;
}

function summarize(tenant: string, results: QuestionResult[]): EvalRun["summary"] {
  const by_tag: Record<string, { passed: number; total: number }> = {};
  for (const r of results) for (const t of r.tags) {
    by_tag[t] ??= { passed: 0, total: 0 };
    by_tag[t].total++;
    if (r.pass) by_tag[t].passed++;
  }
  const leak = results.some(
    (r) => r.failures.some((f) => f.startsWith("LEAK")) ||
      (r.tags.some((t) => t === "isolation" || t === "canary") && r.failures.some((f) => f.includes("forbidden"))),
  );
  const passed = results.filter((r) => r.pass).length;
  return {
    total: results.length,
    passed,
    pass_rate: results.length ? Math.round((passed / results.length) * 1000) / 1000 : 0,
    leak_test: leak ? "fail" : "pass",
    grounding_failures: results.filter((r) => !r.answer.grounding.passed).length,
    escalations: results.filter((r) => r.answer.escalate).length,
    by_tag,
    input_tokens: results.reduce((n, r) => n + r.answer.usage.input_tokens, 0),
    output_tokens: results.reduce((n, r) => n + r.answer.usage.output_tokens, 0),
    cost_usd: Math.round(results.reduce((n, r) => n + r.answer.usage.cost_usd, 0) * 1e6) / 1e6,
  };
}

/** Average live cost per question from earlier live runs, if any. */
async function pastAverage(tenant: string, root: string): Promise<number | null> {
  const dir = path.join(root, "evals", tenant, "runs");
  if (!existsSync(dir)) return null;
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".json") && !f.includes("-mock")).sort().reverse()) {
    const run = JSON.parse(await readFile(path.join(dir, f), "utf8")) as EvalRun;
    if (run.summary.total) return run.summary.cost_usd / run.summary.total;
  }
  return null;
}

/** Cost estimate for a live run: past average if there is one, otherwise prompt size plus the full output cap. */
export async function estimateRun(tenant: string, batch: boolean, root = ROOT): Promise<{ questions: number; usd: number; basis: string }> {
  const set = await loadQuestionSet(tenant, root);
  const avg = await pastAverage(tenant, root);
  if (avg !== null) return { questions: set.questions.length, usd: avg * set.questions.length * (batch ? BATCH_DISCOUNT : 1), basis: "average of the last live run" };
  let usd = 0;
  for (const q of set.questions) {
    const { request } = await prepare(tenant, q.question, q.as_of ?? set.default_as_of, root);
    const input = estimateTokens(request.system + request.prompt) + SCHEMA_TOKENS;
    usd += (input * PRICE_PER_MTOK.input + MAX_OUTPUT_TOKENS * PRICE_PER_MTOK.output) / 1e6;
  }
  return { questions: set.questions.length, usd: usd * (batch ? BATCH_DISCOUNT : 1), basis: "prompt size, worst-case output" };
}

export async function runEval(tenant: string, provider: ModelProvider, opts: { batch?: boolean; root?: string; write?: boolean } = {}): Promise<{ run: EvalRun; file: string | null }> {
  const root = opts.root ?? ROOT;
  const set = await loadQuestionSet(tenant, root);
  const started = new Date().toISOString();
  const live = provider.name !== "mock";
  const batch = Boolean(opts.batch) && live;
  if (live) await assertBudget(root);
  clearDedupe();
  const answers: Answer[] = [];
  // Questions whose reply couldn't be read or never came, or that the daily budget stopped.
  // Each fails, whatever it expected, so none passes as the escalation it was hoping for.
  const noReply = new Map<number, string>();
  if (batch) {
    const prepared = await Promise.all(set.questions.map((q) => prepare(tenant, q.question, q.as_of ?? set.default_as_of, root)));
    const requests = prepared.map((p) => p.request);
    const results = await provider.completeMany(requests).catch(async (e: unknown) => {
      // The batch may be billed though no usage came back.
      if (e instanceof ModelCallError && e.kind === "lost") await recordSpend(requests.reduce((n, r) => n + costUsd(worstCaseUsage(r), true), 0), root);
      throw e;
    });
    for (const [i, q] of set.questions.entries()) {
      const { context, openConflicts } = prepared[i]!;
      const r = results[i]!;
      if (!r.draft) noReply.set(i, r.unreadable ?? "The model's reply couldn't be read.");
      // Batch mode has no retry: a failed grounding check escalates straight away.
      answers.push(finalize({ tenant, question: q.question, asOf: q.as_of ?? set.default_as_of, context, openConflicts, draft: r.draft, problems: r.draft ? checkGrounding(r.draft, context) : [noReply.get(i)!], attempts: 1, usage: r.usage, batch: true, provider: provider.name, escalateReason: noReply.get(i) }));
    }
    await recordSpend(answers.reduce((n, a) => n + costUsd(a.usage, true), 0), root);
  } else {
    for (const [i, q] of set.questions.entries()) {
      const asOf = q.as_of ?? set.default_as_of;
      try {
        const answer = await respond(tenant, q.question, asOf, { root, provider });
        if (answer.escalate_reason === DAILY_BUDGET_REASON) noReply.set(i, "the daily budget ran out");
        answers.push(answer);
      } catch (e) {
        if (!(e instanceof FailedAttemptError)) throw e;
        noReply.set(i, e.message);
        const { context, openConflicts } = await prepare(tenant, q.question, asOf, root);
        answers.push(finalize({ tenant, question: q.question, asOf, context, openConflicts, draft: null, problems: [e.message], attempts: e.attempts, usage: e.usage, batch: false, provider: provider.name, escalateReason: e.message }));
      }
    }
  }
  const results: QuestionResult[] = set.questions.map((q, i) => {
    const failures = [...(noReply.has(i) ? [`no answer: ${noReply.get(i)}`] : []), ...score(q, answers[i]!, tenant)];
    return { id: q.id, question: q.question, as_of: q.as_of ?? set.default_as_of, tags: q.tags ?? [], expected: q.expect.outcome, pass: failures.length === 0, failures, answer: answers[i]! };
  });
  const run: EvalRun = {
    tenant, provider: provider.name, model: answers[0]?.model ?? provider.name, mode: batch ? "batch" : "single",
    started, finished: new Date().toISOString(), summary: summarize(tenant, results), results,
  };
  let file: string | null = null;
  if (opts.write !== false) {
    const dir = path.join(root, "evals", tenant, "runs");
    await mkdir(dir, { recursive: true });
    file = path.join(dir, `${started.replace(/[:.]/g, "-")}-${provider.name}.json`);
    await writeFile(file, JSON.stringify(run, null, 2) + "\n");
  }
  return { run, file };
}

export { EVAL_CONFIRM_ABOVE_USD };
