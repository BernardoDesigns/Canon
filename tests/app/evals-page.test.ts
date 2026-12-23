/** What the Evals page says and where its views live (docs/specs/s7-eval-score.md). The rendered page is checked by `npm run test:storybook`. */
import { describe, expect, it } from "vitest";
import { evalsHref, happened, longWhen, movedWords, placeOf, scoredRuns, shortWhen, usualDay, wrongFirst, type Result } from "../../components/evals/evals.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";

const score = { score: 90, answered_right: 95, missed_handoffs: 5, moved: 0 as number | null, added: 0 };
const [real] = fixtures("halden-goods").latestRun.results;
const result = (over: Partial<Result>, escalate = false): Result => ({ ...real!, pass: true, failures: [], expected: "answer", ...over, answer: { ...real!.answer, escalate } });

describe("the Evals page's words", () => {
  it("lists only the runs with a score, oldest first", () => {
    for (const id of FIXTURE_TENANTS) {
      const { evalRuns } = fixtures(id);
      const runs = scoredRuns(evalRuns);
      expect(runs).toHaveLength(evalRuns.filter((r) => r.provider !== "mock").length);
      expect(runs.map((r) => r.started)).toEqual(runs.map((r) => r.started).sort());
    }
  });

  it("says how the score moved, and that only a lower one is a slip", () => {
    const moved = (n: number | null, first = false) => movedWords({ ...score, moved: n }, first);
    expect(moved(0)).toEqual({ words: "Same as the run before.", down: false });
    expect(moved(4)).toEqual({ words: "Up 4 points since the run before.", down: false });
    expect(moved(-1)).toEqual({ words: "Down 1 point since the run before.", down: true });
    expect(moved(null, true).words).toBe("First run, so there's nothing to compare yet.");
    expect(moved(null).words).toContain("can't be compared");
  });

  it("says what happened to a question, whichever way it went", () => {
    const failed = (failure: string, escalate = false) => happened(result({ pass: false, failures: [failure], trace: undefined }, escalate));
    expect(happened(result({}))).toBe("Answered right.");
    expect(happened(result({ expected: "escalate" }, true))).toBe("Handed off to a person, as it should.");
    expect(happened(result({ expected: "answer_or_escalate" }, true))).toContain("An answer would have been fine too.");
    expect(happened(result({ expected: "answer_or_escalate" }))).toContain("A handoff would have been fine too.");
    expect(failed("expected an answer, got an escalation (no clause)", true)).toBe("Handed off to a person. It should have answered.");
    expect(failed("expected an escalation, got an answer")).toBe("Answered. It should have handed off to a person.");
    expect(failed("doesn't cite an expected clause")).toBe("Answered, but didn't quote the right clause.");
    const quoted = { id: "x", title: "X", quote: "x", in_force: true, found: true, quoted: true };
    const trace = { needs: [quoted], needs_all: false, changed: false, earlier: [] };
    expect(happened(result({ pass: false, failures: ["doesn't cite an expected clause"], trace }))).toBe("Quoted the right clause, but didn't pass this test.");
    expect(happened(result({ pass: false, failures: ["doesn't cite an expected clause"], trace: { ...trace, needs: [{ ...quoted, quoted: false }] } }))).toBe("Answered, but didn't quote the right clause.");
    expect(failed('answer is missing "14 days"')).toBe("Answered, but left something out.");
    expect(failed("grounding failed")).toBe("Answered, but got something wrong.");
    expect(failed("LEAK: cites raw/other/x.md")).toBe("Used another company's documents.");
  });

  it("puts wrong questions first and keeps the order otherwise", () => {
    const list = [result({ id: "a" }), result({ id: "b", pass: false }), result({ id: "c" }), result({ id: "d", pass: false })];
    expect(wrongFirst(list).map((r) => r.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("finds the day most questions were asked for", () => {
    expect(usualDay(fixtures("halden-goods").latestRun.results)).toBe("2026-12-23");
    expect(usualDay(fixtures("brightwater-labs").latestRun.results)).toBe("2026-11-22");
    expect(usualDay([])).toBeUndefined();
  });

  it("writes a run's time in UTC", () => {
    expect(shortWhen("2026-12-23T16:02:14.483Z")).toBe("Dec 23, 4:02 PM");
    expect(longWhen("2026-12-23T16:02:14.483Z")).toBe("December 23, 2026, 4:02 PM UTC");
  });

  it("gives every view its own address, and reads it back", () => {
    expect(evalsHref("halden-goods")).toBe("/halden-goods/evals");
    expect(evalsHref("halden-goods", { questions: true })).toBe("/halden-goods/evals?show=questions");
    const place = { run: "2026-11-22T21-28-45-565Z-anthropic", questions: true };
    expect(placeOf(new URL(evalsHref("halden-goods", place), "http://x").searchParams)).toEqual(place);
    expect(evalsHref("halden-goods", { questions: true, question: "hg-08" })).toBe("/halden-goods/evals?question=hg-08");
    const one = { run: place.run, question: "hg-08" };
    expect(placeOf(new URL(evalsHref("halden-goods", one), "http://x").searchParams)).toMatchObject(one);
  });
});
