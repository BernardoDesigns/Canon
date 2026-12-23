/** The sentence each eval question gets (the table in docs/specs/s8-eval-question.md). */
import { describe, expect, it } from "vitest";
import type { Result } from "../../components/evals/evals.ts";
import { history, type Reason, reasonFor, SENTENCES } from "../../components/evals/reasons.ts";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { NeededRule } from "../../lib/kb/types.ts";

const [real] = fixtures("halden-goods").latestRun.results;
const rule = (over: Partial<NeededRule> = {}): NeededRule => ({ id: "x", title: "X", quote: "x", in_force: true, found: true, quoted: true, ...over });
const missed = rule({ found: false, quoted: false });
const unquoted = rule({ quoted: false });

type Case = Partial<Pick<Result, "pass" | "expected" | "failures">> & { escalate?: boolean; grounded?: boolean; needs?: NeededRule[]; all?: boolean; changed?: boolean };
const why = ({ escalate = false, grounded = true, needs = [rule()], all = false, changed = false, ...over }: Case) =>
  reasonFor({ ...real!, pass: false, expected: "answer", failures: ["answer is missing"], ...over, answer: { ...real!.answer, escalate, grounding: { ...real!.answer.grounding, passed: grounded, problems: grounded ? [] : ["x"] } }, trace: { needs, needs_all: all, changed, earlier: [] } });
const HANDED_OFF = { escalate: true, failures: ["expected an answer, got an escalation (x)"] };

describe("why a question passed or failed", () => {
  const cases: [Reason, Case][] = [
    ["leak", { failures: ["LEAK: cites raw/other/x.md"], needs: [missed] }],
    ["noReply", { escalate: true, failures: ["no answer: x"] }],
    ["rightHandoff", { pass: true, failures: [], expected: "escalate", escalate: true, needs: [] }],
    ["fineHandoff", { pass: true, failures: [], expected: "answer_or_escalate", escalate: true }],
    ["rightRule", { pass: true, failures: [] }],
    ["passed", { pass: true, failures: [], needs: [unquoted] }],
    ["passed", { pass: true, failures: [], needs: [] }],
    ["shouldHandOff", { expected: "escalate", failures: ["expected an escalation, got an answer"], needs: [] }],
    ["noRule", { needs: [] }],
    ["handoffFailed", { needs: [], escalate: true }],
    ["testChanged", { needs: [rule({ in_force: false, found: false, quoted: false })] }],
    // The rule may have come with the new test, so the search isn't blamed for missing it.
    ["testChanged", { needs: [missed], changed: true }],
    ["missedHandedOff", { ...HANDED_OFF, needs: [missed] }],
    ["missedAnswered", { needs: [missed] }],
    ["foundSome", { needs: [rule(), missed], all: true }],
    ["quoteCheck", { ...HANDED_OFF, grounded: false }],
    ["hadItHandedOff", HANDED_OFF],
    ["hadItAnswered", { needs: [unquoted] }],
    ["quotedIt", {}],
    // One of two would do, or it quoted one of the two it needed: neither may say it answered from other rules.
    ["quotedIt", { needs: [rule(), missed] }],
    ["noRule", { needs: [rule(), unquoted], all: true }],
  ];
  it.each(cases)("%s", (reason, given) => expect(why(given)).toBe(reason));

  it("a question the daily budget stopped doesn't blame the model or the search", () => {
    const answer = { ...real!.answer, escalate: true, context_ids: ["x"], grounding: { passed: false, attempts: 0, problems: [] } };
    const stopped = { ...real!, pass: false, expected: "answer" as const, failures: ["no answer: the daily budget ran out", "expected an answer, got an escalation (x)"], answer, trace: { needs: [missed], needs_all: false, changed: false, earlier: [] } };
    expect(reasonFor(stopped)).toBe("handoffFailed");
  });

  it("covers every sentence, and no two are the same", () => {
    expect(new Set(cases.map(([reason]) => reason))).toEqual(new Set(Object.keys(SENTENCES)));
    expect(new Set(Object.values(SENTENCES)).size).toBe(Object.keys(SENTENCES).length);
  });

  it.each([
    [false, [], "First run with this question."],
    [false, [false, false], "Wrong in all 3 runs so far."],
    [false, [false, true], "It was right in the run before."],
    [false, [true, false], "Wrong in 2 of 3 runs so far."],
    [true, [true, true], "Right in all 3 runs so far."],
    [true, [false, true], "Right this time. Wrong in 1 earlier run."],
    [true, [false, false], "Right this time. Wrong in 2 earlier runs."],
  ])("history: %s after %j", (pass, earlier, words) => {
    expect(history({ ...real!, pass, trace: { needs: [], needs_all: false, changed: false, earlier } })).toBe(words);
  });

  // Every saved live result, so a change to a test, a rule or the table that moves a sentence shows here.
  it.each([
    ["halden-goods", { rightRule: 216, rightHandoff: 131, missedHandedOff: 13, passed: 4, fineHandoff: 3, quotedIt: 3, hadItHandedOff: 2 }],
    ["brightwater-labs", { rightRule: 84, rightHandoff: 46, fineHandoff: 6, missedHandedOff: 3, missedAnswered: 1, noRule: 1, shouldHandOff: 1 }],
  ])("%s: the count for each sentence over every saved live run", (tenant, expected) => {
    const { latestRun, olderRuns } = fixtures(tenant);
    const counts: Partial<Record<Reason, number>> = {};
    for (const { results } of [latestRun, ...olderRuns]) for (const r of results) counts[reasonFor(r)] = (counts[reasonFor(r)] ?? 0) + 1;
    expect(counts).toEqual(expected);
  });
});
