/** Matching a run to the rules its tests name (docs/specs/s8-eval-question.md, S8a). */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { EvalRun as SavedRun } from "../../engine/eval-run.ts";
import { isLive } from "../../engine/eval-score.ts";
import { loadQuestionSet } from "../../engine/evals.ts";
import { EVALS_DIR } from "../../engine/paths.ts";
import { loadTenants } from "../../engine/tenants.ts";
import { loadWiki } from "../../engine/wiki.ts";
import { clausesHolding, traceRun } from "../../lib/kb/trace.ts";

const runsOf = (tenant: string) => {
  const dir = path.join(EVALS_DIR, tenant, "runs");
  return readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as SavedRun).filter(isLive).sort((a, b) => a.started.localeCompare(b.started));
};
const halden = runsOf("halden-goods");
const RUG = "hg-08";

describe("the rules a run needed", () => {
  for (const { id } of loadTenants()) {
    it(`${id}: every quote a test names is in exactly one clause`, async () => {
      const clauses = (await loadWiki(id)).pages.filter((p) => p.data.type === "clause");
      for (const q of (await loadQuestionSet(id)).questions) {
        for (const cite of q.expect.cites ?? []) expect(clausesHolding(clauses, cite).map((c) => c.id), `${q.id}: ${cite.quote}`).toHaveLength(1);
      }
    });
  }

  it("the rug question: the rule was in force, never found and never quoted, in every run so far", async () => {
    const latest = halden.at(-1)!;
    const { trace } = (await traceRun("halden-goods", latest, halden)).results.find((r) => r.id === RUG)!;
    expect(trace!.needs).toHaveLength(1);
    expect(trace!.needs[0]).toMatchObject({ in_force: true, found: false, quoted: false });
    expect(trace!.needs[0]!.quote).toContain("We don't offer direct exchanges.");
    expect(trace!.earlier).toEqual(halden.slice(0, -1).map(() => false));
  });

  it("the first run has nothing before it, and a run never counts itself or a later one", async () => {
    expect((await traceRun("halden-goods", halden[0]!, halden)).results.every((r) => r.trace!.earlier.length === 0)).toBe(true);
    expect((await traceRun("halden-goods", halden[1]!, halden)).results.find((r) => r.id === RUG)!.trace!.earlier).toHaveLength(1);
  });

  it("a question reworded since isn't counted as the same one", async () => {
    const [first, second] = halden as [SavedRun, SavedRun];
    const reworded = { ...first, results: first.results.map((r) => ({ ...r, question: `${r.question} Really?` })) };
    expect((await traceRun("halden-goods", second, [reworded, second])).results.every((r) => r.trace!.earlier.length === 0)).toBe(true);
  });

  it("a test that has changed since the run says so, whether its question or what it should do", async () => {
    const changed = async (over: Partial<SavedRun["results"][number]>) => {
      const latest = halden.at(-1)!;
      const run = { ...latest, results: latest.results.map((r) => ({ ...r, ...over })) };
      return (await traceRun("halden-goods", run, [])).results.find((r) => r.id === RUG)!.trace!.changed;
    };
    expect(await changed({})).toBe(false);
    expect(await changed({ question: "Something else?" })).toBe(true);
    expect(await changed({ expected: "answer_or_escalate" })).toBe(true);
    // The real one: the refund question's rule was written after this run, and its test changed with it.
    const run = halden.find((r) => r.started.startsWith("2026-12-23T16:02"))!;
    expect((await traceRun("halden-goods", run, halden)).results.find((r) => r.id === "hg-09")!.trace!.changed).toBe(true);
  });

  it("refuses a run of another company", async () => {
    await expect(traceRun("brightwater-labs", halden[0]!, [])).rejects.toThrow("another company");
  });

  it("a rule asked about before it took effect isn't in force", async () => {
    const latest = halden.at(-1)!;
    const long = { ...latest, results: latest.results.map((r) => ({ ...r, as_of: "1999-01-01" })) };
    const needs = (await traceRun("halden-goods", long, [])).results.flatMap((r) => r.trace!.needs);
    expect(needs.length).toBeGreaterThan(0);
    expect(needs.some((rule) => rule.in_force)).toBe(false);
  });

  it("names every rule a run read and quoted, and gives every quote a list of sources", async () => {
    for (const run of halden) {
      const { results, clause_titles } = await traceRun("halden-goods", run, halden);
      const ids = results.flatMap((r) => [...r.answer.context_ids, ...r.answer.citations.map((c) => c.clause_id)]);
      expect(ids.filter((id) => !clause_titles![id])).toEqual([]);
      expect(results.flatMap((r) => r.answer.citations).every((c) => c.sources.length > 0)).toBe(true);
    }
  });
});
