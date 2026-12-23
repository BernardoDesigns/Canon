/** The sentence each eval question gets (the table in docs/specs/s8-eval-question.md). */
import { describe, expect, it } from "vitest";
import type { Result } from "../../components/evals/evals.ts";
import { type Reason, reasonFor, SENTENCES } from "../../components/evals/reasons.ts";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { NeededRule } from "../../lib/kb/types.ts";

const [real] = fixtures("halden-goods").latestRun.results;
const rule = (over: Partial<NeededRule> = {}): NeededRule => ({ id: "x", title: "X", quote: "x", in_force: true, found: true, quoted: true, ...over });
const missed = rule({ found: false, quoted: false });
const unquoted = rule({ quoted: false });

type Case = Partial<Pick<Result, "pass" | "expected" | "failures">> & { escalate?: boolean; grounded?: boolean; needs?: NeededRule[]; all?: boolean };
const why = ({ escalate = false, grounded = true, needs = [rule()], all = false, ...over }: Case) =>
  reasonFor({ ...real!, pass: false, expected: "answer", failures: ["answer is missing"], ...over, answer: { ...real!.answer, escalate, grounding: { ...real!.answer.grounding, passed: grounded } }, trace: { needs, needs_all: all, earlier: [] } });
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

  it("covers every sentence, and no two are the same", () => {
    expect(new Set(cases.map(([reason]) => reason))).toEqual(new Set(Object.keys(SENTENCES)));
    expect(new Set(Object.values(SENTENCES)).size).toBe(Object.keys(SENTENCES).length);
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
