/**
 * Fixture data and a fixture client for stories (docs/plans/phase-2.md, section 5).
 *
 * `fixtureClient` has exactly the shape of the real `kbClient`, but never touches
 * the network: it answers from committed data built by `npm run fixtures:build`.
 * Browser-safe: no Node imports, no engine code, no server reader.
 *
 * Each tenant's data comes only from its own file. Asking for one tenant never
 * returns another tenant's content.
 */
import type { KbClient, Result } from "../client.ts";
import { clauseTitles, clauseView } from "../clause.ts";
import type { ApiError, AskInput, ClauseView, Decision, DemoQuestion, EvalRun, EvalRunSummary, OpenQuestion, ReviewInput, TitledAnswer, WikiRule } from "../types.ts";
import brightwater from "./brightwater-labs.ts";
import halden from "./halden-goods.ts";
import type { TenantFixture } from "./types.ts";

export type { TenantFixture };
export type { KbClient };

/**
 * - `ok`: answers from the fixtures.
 * - `loading`: every call stays pending forever, for loading states.
 * - `error`: every call fails with `error` (default: rate limited, 429).
 * - `empty`: no open questions, no decisions, no eval runs, no answers.
 */
export type Scenario = "ok" | "loading" | "error" | "empty";
export const SCENARIOS: readonly Scenario[] = ["ok", "loading", "error", "empty"];

const FIXTURES: Record<string, TenantFixture> = {
  "halden-goods": halden,
  "brightwater-labs": brightwater,
};

export const FIXTURE_TENANTS: readonly string[] = Object.keys(FIXTURES);

/** This tenant's fixture data. Throws for an unknown tenant instead of falling back to another one. */
export function fixtures(tenant: string): TenantFixture {
  const f = FIXTURES[tenant];
  if (!f) throw new Error(`No fixtures for tenant "${tenant}"`);
  return f;
}

const DEFAULT_ERROR: { status: number } & ApiError = { status: 429, state: "rate_limited", error: "Too many requests. Try again in a minute." };
const key = (q: string) => q.trim().toLowerCase().replace(/[\s?.!]+$/, "");

export function fixtureClient(tenant: string, scenario: Scenario = "ok", error: { status: number } & ApiError = DEFAULT_ERROR): KbClient {
  const data = fixtures(tenant);
  function respond<T>(make: () => Result<T>): Promise<Result<T>> {
    if (scenario === "loading") return new Promise<Result<T>>(() => {});
    if (scenario === "error") return Promise.resolve({ ok: false, ...error });
    return Promise.resolve(make());
  }
  const notFound = (what: string): Result<never> => ({ ok: false, status: 404, state: "not_found", error: `No fixture for ${what}` });
  const empty = scenario === "empty";
  // The pages don't say which conflicts are open. The recorded answers list the ones that are, and a settled one says so
  // only on answers from that day on, so those win. clauseView checks the day.
  const listed = data.answers.flatMap((e) => e.answer.conflicts).sort((a, b) => Number(Boolean(a.settled_by)) - Number(Boolean(b.settled_by)));
  const conflicts = [...new Map(listed.map((c) => [c.id, c])).values()];

  return {
    ask: (input: AskInput) =>
      respond<TitledAnswer>(() => {
        const hit = empty
          ? undefined
          : data.answers.find((e) => key(e.question) === key(input.question) && (!input.as_of || e.as_of === input.as_of));
        return hit
          ? { ok: true, data: { ...hit.answer, clause_titles: clauseTitles(data.index.pages, hit.answer) } }
          : notFound(`the question "${input.question}"`);
      }),
    demoLive: () => respond(() => ({ ok: true, data: { live: false } })),
    clause: (name: string) =>
      respond<ClauseView>(() => {
        const view = empty ? null : clauseView(data.index.pages, conflicts, `${tenant}/clauses/${name}`, new Date().toISOString().slice(0, 10));
        return view ? { ok: true, data: view } : { ok: false, status: 404, state: "not_found", error: "No such clause for this company." };
      }),
    wiki: () =>
      respond<WikiRule[]>(() => {
        const { pages } = data.index;
        const day = new Date().toISOString().slice(0, 10);
        const clauses = pages.filter((p) => p.type === "clause" && p.quote);
        const name = (id: string) => id.split("@")[0];
        const rules = empty
          ? []
          : clauses
              // Same test as the engine's inForce: in its dates and not a draft.
              .filter((c) => c.status !== "draft" && !!c.effective_from && c.effective_from <= day && (!c.effective_to || day <= c.effective_to))
              .map((c) => ({
                ...clauseView(pages, conflicts, c.id, day)!,
                changed: clauses.some((o) => name(o.id) === name(c.id) && (o.version ?? 0) < (c.version ?? 0)),
                topics: pages.filter((p) => p.type === "topic" && p.links.includes(c.id)).map((p) => ({ id: p.id, title: p.title })),
              }));
        return { ok: true, data: rules };
      }),
    questions: () => respond<OpenQuestion[]>(() => ({ ok: true, data: empty ? [] : data.questions })),
    demoQuestions: () =>
      respond<DemoQuestion[]>(() => ({
        ok: true,
        data: empty
          ? []
          : data.answers.map(({ question, as_of, recorded_at, answer }) => ({ question, as_of, recorded_at, escalate: answer.escalate, conflicts: answer.conflicts.length })),
      })),
    review: (input: ReviewInput) =>
      respond<Decision>(() => {
        const by = { at: "2026-11-23T12:00:00.000Z", reviewer: "owner@example.com", note: input.note ?? null };
        return {
          ok: true,
          data:
            "question" in input
              ? { ...by, question: input.question, outcome: input.outcome, source: input.source ?? null, answer: input.answer ?? null }
              : { ...by, target: input.target, decision: input.decision, override: input.override ?? null },
        };
      }),
    decisions: () => respond<Decision[]>(() => ({ ok: true, data: empty ? [] : data.decisions })),
    evalRuns: () => respond<EvalRunSummary[]>(() => ({ ok: true, data: empty ? [] : data.evalRuns })),
    evalRun: (id: string) =>
      respond<EvalRun>(() => {
        const summary = data.evalRuns.find((r) => r.id === id);
        if (empty || !summary) return notFound(`the eval run "${id}"`);
        const live = [data.latestRun, ...data.olderRuns].find((r) => r.started === summary.started);
        const { id: _id, score: _score, ...mock } = summary;
        return { ok: true, data: live ?? { ...mock, results: [] } };
      }),
  };
}
