import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemoResponses } from "../../engine/demo.ts";
import { makeFixture, page } from "./fixture.ts";

const result = (tenant: string, id: string, over: Record<string, unknown> = {}) => ({
  id, question: `Question ${id}?`, as_of: "2026-11-22", tags: [], pass: true, failures: [],
  answer: { tenant, question: `Question ${id}?`, as_of: "2026-11-22", answer: "A.", citations: [{ clause_id: `${tenant}/clauses/c@v1`, quote: "q", source: `raw/${tenant}/2026-06-01/policy.md`, sources: [`raw/${tenant}/2026-06-01/policy.md`], effective_from: "2026-06-01" }], confidence: "high", escalate: false, escalate_reason: null, policy_age_days: 1, grounding: { passed: true, attempts: 1, problems: [] }, usage: {}, provider: "anthropic", model: "claude-sonnet-5-5", context_ids: [], ...over },
});
const run = (tenant: string, started: string, results: unknown[], leak = "pass") =>
  JSON.stringify({ tenant, provider: "anthropic", model: "claude-sonnet-5-5", mode: "single", started, finished: started, summary: { leak_test: leak }, results });
const repo = (overrides: Record<string, string | null> = {}) => makeFixture({
  "evals/acme/runs/2026-11-01T00-00-00-000Z-anthropic.json": run("acme", "2026-11-01T00:00:00.000Z", [result("acme", "old")]),
  "evals/acme/runs/2026-11-20T00-00-00-000Z-anthropic.json": run("acme", "2026-11-20T00:00:00.000Z", [result("acme", "a1"), result("acme", "a2", { escalate: true, answer: null, citations: [] })]),
  "evals/acme/runs/2026-11-21T00-00-00-000Z-mock.json": run("acme", "2026-11-21T00:00:00.000Z", [result("acme", "mock")]),
  "evals/other/runs/2026-11-20T00-00-00-000Z-anthropic.json": run("other", "2026-11-20T00:00:00.000Z", [result("other", "o1")]),
  ...overrides,
});

describe("npm run demo:build", () => {
  afterEach(() => vi.restoreAllMocks());

  it("adds the conflicts open in the wiki now, for answers that cite them", async () => {
    const between = ["acme/clauses/c@v1", "acme/clauses/return-window@v2"];
    const conflict = (resolution: string) => ({ "wiki/acme/conflicts/k.md": page({ id: "acme/conflicts/k", type: "conflict", title: "K", sources: [], between, kind: "superseded", resolution }, "K.") });
    const built = async (resolution: string) => (await buildDemoResponses(repo(conflict(resolution)))).responses.entries.map((e) => e.answer.conflicts);
    expect(await built("open")).toEqual([[{ id: "acme/conflicts/k", title: "K", kind: "superseded", between }], [], []]);
    expect(await built("c@v1 stands")).toEqual([[], [], []]);
  });

  it("trims and logs a stray brace in a reason, and leaves the recorded run alone", async () => {
    const file = "evals/acme/runs/2026-11-20T00-00-00-000Z-anthropic.json";
    const recorded = run("acme", "2026-11-20T00:00:00.000Z", [result("acme", "a2", { escalate: true, answer: null, citations: [], escalate_reason: "Not covered.}" })]);
    const root = repo({ [file]: recorded });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { responses } = await buildDemoResponses(root);
    expect(responses.entries[0]!.answer.escalate_reason).toBe("Not covered.");
    expect(warn.mock.calls).toEqual([[`Trimmed "}" from the end of a model's escalation reason (${file} a2)`]]);
    expect(readFileSync(path.join(root, file), "utf8")).toBe(recorded);
  });

  it("copies each tenant's latest live run, ignoring older and mock runs", async () => {
    const root = repo();
    const { responses } = await buildDemoResponses(root, new Date("2026-11-22T23:00:00Z"));
    expect(responses.from).toEqual(["evals/acme/runs/2026-11-20T00-00-00-000Z-anthropic.json", "evals/other/runs/2026-11-20T00-00-00-000Z-anthropic.json"]);
    expect(responses.entries.map((e) => `${e.tenant}:${e.question}`)).toEqual(["acme:Question a1?", "acme:Question a2?", "other:Question o1?"]);
    expect(responses.entries[0]!.recorded_at).toBe("2026-11-20T00:00:00.000Z");
    expect(JSON.parse(readFileSync(path.join(root, "demo/responses.json"), "utf8"))).toEqual(responses);
  });
  it("keeps the runs it was built from when a newer one lands, until it's asked for the latest", async () => {
    const root = repo();
    const first = (await buildDemoResponses(root)).responses.from;
    const newer = "evals/acme/runs/2026-11-25T00-00-00-000Z-anthropic.json";
    writeFileSync(path.join(root, newer), run("acme", "2026-11-25T00:00:00.000Z", [result("acme", "new")]));
    expect((await buildDemoResponses(root)).responses.from).toEqual(first);
    expect((await buildDemoResponses(root, undefined, { latest: true })).responses.from).toEqual([newer, first[1]]);
  });
  it("refuses a tenant with no live run", async () => {
    await expect(buildDemoResponses(repo({ "evals/other/runs/2026-11-20T00-00-00-000Z-anthropic.json": null }))).rejects.toThrow(/No live eval run for other/);
  });
  it("refuses a run that failed the leak test", async () => {
    await expect(buildDemoResponses(repo({ "evals/other/runs/2026-11-20T00-00-00-000Z-anthropic.json": run("other", "2026-11-20T00:00:00.000Z", [result("other", "o1")], "fail") }))).rejects.toThrow(/leak test/);
  });
  it("refuses an answer that cites another tenant's source", async () => {
    const bad = result("other", "o1", { citations: [{ clause_id: "x", quote: "q", source: "raw/other/2026-06-01/policy.md", sources: ["raw/other/2026-06-01/policy.md", "raw/acme/2026-06-01/policy.md"], effective_from: "2026-06-01" }] });
    await expect(buildDemoResponses(repo({ "evals/other/runs/2026-11-20T00-00-00-000Z-anthropic.json": run("other", "2026-11-20T00:00:00.000Z", [bad]) }))).rejects.toThrow(/outside raw\/other/);
  });
  it("refuses an answer that didn't pass the grounding check", async () => {
    const bad = result("other", "o1", { grounding: { passed: false, attempts: 2, problems: ["x"] } });
    await expect(buildDemoResponses(repo({ "evals/other/runs/2026-11-20T00-00-00-000Z-anthropic.json": run("other", "2026-11-20T00:00:00.000Z", [bad]) }))).rejects.toThrow(/grounding/);
  });
});
