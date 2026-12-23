import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { EvalRun, QuestionResult } from "../../engine/eval-run.ts";
import { type Expected, isLive, scoreRun, withExpected } from "../../engine/eval-score.ts";
import { loadQuestionSet } from "../../engine/evals.ts";
import { EVALS_DIR } from "../../engine/paths.ts";
import { loadTenants } from "../../engine/tenants.ts";
import { runSummaries } from "../../lib/kb/server.ts";

const result = (id: string, expected: Expected | undefined, pass: boolean, escalate = expected === "escalate" ? pass : false) =>
  ({ id, question: `${id}?`, as_of: "2026-11-22", tags: [], expected, pass, failures: [], answer: { escalate } }) as unknown as QuestionResult;
const run = (results: QuestionResult[], started = "2026-11-22T10:00:00.000Z", provider = "anthropic") =>
  ({ tenant: "acme", provider, model: "m", mode: "single", started, finished: started, summary: {}, results }) as unknown as EvalRun;

describe("the eval score (docs/specs/s7-eval-score.md)", () => {
  it("is answered right minus missed handoffs, and an either-way question is outside it", () => {
    const r = run([result("a", "answer", true), result("b", "answer", true), result("c", "answer", false), result("d", "escalate", true), result("e", "escalate", false), result("f", "answer_or_escalate", false)]);
    expect(scoreRun(r, null)).toEqual({ score: 17, answered_right: 67, missed_handoffs: 50, moved: null, added: 0 });
  });
  it("can go below zero", () => {
    expect(scoreRun(run([result("a", "answer", false), result("b", "escalate", false)]), null)?.score).toBe(-100);
  });
  it("a handoff that failed for another reason isn't a missed one", () => {
    expect(scoreRun(run([result("a", "answer", true), result("b", "escalate", false, true)]), null)?.missed_handoffs).toBe(0);
  });
  it("new questions change the score but not how far it moved", () => {
    const before = run([result("a", "answer", true), result("b", "answer", false)]);
    const after = run([result("a", "answer", true), result("b", "answer", false), result("c", "answer", true), result("d", "escalate", false)]);
    expect(scoreRun(after, before)).toMatchObject({ score: -33, moved: 0, added: 2 });
  });
  it("a question whose rule changed counts as new", () => {
    const before = run([result("a", "answer", true), result("b", "escalate", false)]);
    const after = run([result("a", "answer", true), result("b", "answer_or_escalate", true)]);
    expect(scoreRun(after, before)).toMatchObject({ score: 100, moved: 0, added: 1 });
  });
  it("a mock run, or one with nothing to answer, has no score", () => {
    expect(scoreRun(run([result("a", "answer", true)], undefined, "mock"), null)).toBeNull();
    expect(scoreRun(run([result("a", "escalate", true)]), null)).toBeNull();
  });
  it("an older run is read against today's questions, and what a run saved wins", () => {
    const filled = withExpected(run([result("a", undefined, true), result("b", "answer", true), result("gone", undefined, true)]), new Map([["a", "answer"], ["b", "escalate"]]));
    expect(filled.results.map((r) => r.expected)).toEqual(["answer", "answer", undefined]);
  });
  it("the list is newest first, and a mock run in between doesn't break the comparison", () => {
    const list = runSummaries([
      { id: "2", run: run([result("a", "answer", false)], "2026-11-22T11:00:00.000Z", "mock") },
      { id: "3", run: run([result("a", "answer", true)], "2026-11-22T12:00:00.000Z") },
      { id: "1", run: run([result("a", "answer", false)]) },
    ], new Map());
    expect(list.map((r) => [r.id, r.score?.moved])).toEqual([["3", 100], ["2", undefined], ["1", null]]);
    expect(list.every((r) => !("results" in r))).toBe(true);
  });
});

describe("the saved runs", () => {
  for (const { id } of loadTenants()) {
    const dir = path.join(EVALS_DIR, id, "runs");
    const live = readdirSync(dir).sort().map((f) => [f, JSON.parse(readFileSync(path.join(dir, f), "utf8")) as EvalRun] as const).filter(([, r]) => isLive(r));
    it(`${id}: every live run says what each question should have done, so a rule changed later never moves an old score`, () => {
      expect(live.length).toBeGreaterThan(1);
      for (const [file, r] of live) expect(r.results.filter((x) => !x.expected).map((x) => x.id), file).toEqual([]);
    });
  }
});

describe("the question sets", () => {
  for (const t of loadTenants()) {
    it(`${t.id}: about half should be handed off, some of them on a false premise`, async () => {
      const { questions } = await loadQuestionSet(t.id);
      const count = (o: Expected) => questions.filter((q) => q.expect.outcome === o).length;
      expect(Math.abs(count("answer") - count("escalate"))).toBeLessThanOrEqual(2);
      const absurd = questions.filter((q) => q.tags?.includes("false-premise"));
      expect(absurd.length).toBeGreaterThanOrEqual(5);
      expect(absurd.every((q) => q.expect.outcome === "escalate")).toBe(true);
    });
  }
});
