/** The words, the counts and the time of Canon's steps (docs/specs/slower-steps.md). What it looks like is checked by tests/storybook/watching.spec.ts. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countLine, pace, readingOf, stepText } from "../../components/ask/watch.ts";
import type { Step } from "../../lib/kb/types.ts";

const rule = (id: string) => ({ id, title: `Rule ${id}`, quote: `Words of ${id}.` });
const search: Step = { step: "search", rules: 1039 };
const pick = (...ids: string[]): Step => ({ step: "pick", rules: ids.map(rule) });
const write: Step = { step: "write" };
const cites = (...ids: string[]) => ({ citations: ids.map((clause_id) => ({ clause_id })) }) as never;

describe("what a step says", () => {
  it.each<[Step[], string]>([
    [[], ""],
    [[search], "Searching 1,039 rules"],
    [[{ step: "search", rules: 1 }], "Searching 1 rule"],
    [[search, pick("a")], "Picking the rules that could answer it"],
    [[search, pick()], "No rule matched"],
    [[search, pick("a"), { step: "write" }], "Reading 1 rule and writing an answer"],
    [[search, pick("a", "b"), { step: "write" }], "Reading 2 rules and writing an answer"],
    [[search, pick("a"), { step: "write", failed: "quote" }], "A quote didn't match. Writing it again."],
    [[search, pick("a"), { step: "write", failed: "other" }], "The answer didn't pass its check. Writing it again."],
    [[search, pick("a"), { step: "check" }], "Checking the quotes, word for word"],
  ])("%j", (steps, text) => expect(stepText(steps)).toBe(text));
});

describe("the count under an answer", () => {
  it("counts a rule quoted twice once", () => expect(countLine([search, pick("a", "b", "c"), write], cites("a", "a", "b"))).toBe("1,039 rules searched, 3 read, 2 quoted"));
  it("says none for a handoff, and for no rule matched", () => {
    expect(countLine([search, pick("a"), write], cites())).toBe("1,039 rules searched, 1 read, none quoted");
    expect(countLine([search, pick()], cites())).toBe("1,039 rules searched, none read, none quoted");
  });
  it("doesn't call a picked rule read when no answer was started, such as when the day's money is gone", () => expect(countLine([search, pick("a", "b")], cites())).toBe("1,039 rules searched, none read, none quoted"));
  it("isn't there for an answer whose steps nobody told, such as a recorded one", () => expect(countLine([], cites("a"))).toBeNull());
});

describe("whether the picked rules are read", () => {
  it.each<[Step[], string]>([
    [[search, pick("a")], "waiting"],
    [[search, pick("a"), write], "reading"],
    [[search, pick("a"), write, { step: "check" }], "read"],
    [[search, pick("a"), write, { step: "check" }, { step: "write", failed: "quote" }], "read"],
  ])("%j", (steps, reading) => expect(readingOf(steps)).toBe(reading));
});

describe("how long a step stays", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const start = () => {
    const from = performance.now();
    const shown: [string, number][] = [];
    const at = () => Math.round(performance.now() - from);
    const steps = pace((step) => shown.push([step.step, at()]));
    const end: number[] = [];
    return { shown, steps, end, done: () => void steps.done().then(() => end.push(at())) };
  };

  it("1.2 seconds each and 3.6 for the writing, when the answer takes longer", async () => {
    const { shown, steps, done, end } = start();
    [search, pick("a"), { step: "write" } as const].forEach(steps.add);
    await vi.advanceTimersByTimeAsync(9000);
    steps.add({ step: "check" });
    done();
    await vi.advanceTimersByTimeAsync(5000);
    expect(shown).toEqual([["search", 0], ["pick", 1200], ["write", 2400], ["check", 9000]]);
    expect(end).toEqual([10_200]);
  });

  it("holds a finished answer back by 4.8 seconds at most, and still shows every step", async () => {
    for (const waited of [0, 600, 1199, 3000]) {
      const { shown, steps, done, end } = start();
      [search, pick("a"), { step: "write" } as const, { step: "check" } as const].forEach(steps.add);
      await vi.advanceTimersByTimeAsync(waited);
      done();
      await vi.advanceTimersByTimeAsync(9000);
      expect(shown.map(([step]) => step)).toEqual(["search", "pick", "write", "check"]);
      expect(end[0]! - waited).toBeLessThanOrEqual(4804);
    }
  });

  it("doesn't hold an answer whose steps nobody told, or whose last step has had its time", async () => {
    const none = start();
    none.done();
    await vi.advanceTimersByTimeAsync(0);
    expect(none.end).toEqual([0]);
    const { steps, done, end } = start();
    steps.add(search);
    await vi.advanceTimersByTimeAsync(1300);
    done();
    await vi.advanceTimersByTimeAsync(0);
    expect(end).toEqual([1300]);
  });
});
