/** What the evidence says the test objected to (docs/specs/s8-eval-question.md). */
import { describe, expect, it } from "vitest";
import type { Result } from "../../components/evals/evals.ts";
import { objections, UNKNOWN } from "../../components/evals/objections.ts";
import { score } from "../../engine/eval-run.ts";
import type { Question } from "../../engine/evals.ts";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { NeededRule } from "../../lib/kb/types.ts";

const [real] = fixtures("halden-goods").latestRun.results;
const RAW = "raw/halden-goods/2026-11-20/returns-policy.md";
const citation = { ...real!.answer.citations[0]!, quote: "Lamps are fragile.", source: RAW, sources: [RAW] };
const rule: NeededRule = { id: "x", title: "X", quote: "x", in_force: true, found: true, quoted: true };

type Case = { expect?: Partial<Question["expect"]>; answer?: Partial<Result["answer"]>; needs?: NeededRule[]; before?: string[]; changed?: boolean };
/** The failures come from the engine's own scorer, so new wording there fails here. */
function lines({ expect: wants = {}, answer: over = {}, needs = [], before = [], changed = false }: Case) {
  const answer = { ...real!.answer, answer: "Yes, within 14 days.", escalate: false, escalate_reason: null, citations: [citation], conflicts: [], grounding: { passed: true, attempts: 1, problems: [] }, ...over } as Result["answer"];
  const expected = wants.outcome ?? "answer";
  const failures = [...before, ...score({ id: "t", question: "q", expect: { ...wants, outcome: expected } } as Question, answer as Parameters<typeof score>[1], "halden-goods")];
  expect(failures).not.toEqual([]);
  return objections({ ...real!, pass: false, expected, failures, answer, trace: { needs, needs_all: Boolean(wants.cites_all_if_answered), changed, earlier: [] } });
}
const HANDED_OFF = { answer: null, escalate: true, escalate_reason: "No clause covers it.", citations: [] };
const elsewhere = [{ source: "raw/halden-goods/2026-11-20/shipping.html", quote: "Lamps are fragile." }];
const WHOLE = "Canon quoted the right words, but not from the document the test looked for.";
const NO_MATCH = "No quote matched both the words and the document the test looked for.";

describe("what the test objected to", () => {
  it.each<[string, Case, string[]]>([
    ["words left out", { expect: { answer_includes: ["1 hour", "$75"] } }, ['The answer left out "1 hour".', 'The answer left out "$75".']],
    ["none of the words that would do", { expect: { answer_includes_any: ["missing", "not found"] } }, ['The answer had to say one of these, and said none: "missing", "not found".']],
    ["words it may not say", { expect: { must_not_include: ["14 days"] } }, ['The answer said "14 days", which the test doesn\'t allow.']],
    ["words a handoff may not say", { expect: { outcome: "escalate", must_not_include: ["No clause"] }, answer: HANDED_OFF }, ['The reason for the handoff said "No clause", which the test doesn\'t allow.']],
    ["words a quote may not hold", { expect: { must_not_cite: ["fragile"] } }, ['A quote included "fragile", which the test doesn\'t allow.']],
    ["part of the right rule from another document", { expect: { cites: elsewhere }, needs: [rule] }, [NO_MATCH]],
    ["the whole rule, when the test has changed since", { expect: { cites: elsewhere }, needs: [{ ...rule, id: citation.clause_id, quote: citation.quote }], changed: true }, [NO_MATCH]],
    ["one of the rules it needed", { expect: { cites: elsewhere, cites_all_if_answered: true }, needs: [rule, { ...rule, quoted: false }] }, ["The test looked for a quote from every rule it names, and at least one was missing or came from another document."]],
    ["no disagreement named", { expect: { conflict_kind: "contradiction" } }, ['The test expected a quote from a disagreement labelled "Real conflict", and there was none.']],
    ["another label", { expect: { conflict_kind: "contradiction" }, answer: { conflicts: [{ id: "c", title: "C", between: [], kind: "superseded" }] as unknown as Result["answer"]["conflicts"] } }, ['The test expected only disagreements labelled "Real conflict", but one is labelled "May be out of date".']],
    ["the right label beside others", { expect: { conflict_kind: "contradiction" }, answer: { conflicts: ["contradiction", "superseded", "two-views"].map((kind) => ({ id: kind, title: "C", between: [], kind })) as unknown as Result["answer"]["conflicts"] } }, ['The test expected only disagreements labelled "Real conflict", but one is labelled "May be out of date" and one "Both may be right".']],
    ["the whole rule from another document", { expect: { cites: elsewhere }, needs: [{ ...rule, id: citation.clause_id, quote: citation.quote }] }, [WHOLE]],
    ["a failed quote check", { answer: { grounding: { passed: false, attempts: 2, problems: ["x"] } } }, ["The answer failed its quote check."]],
    ["a handoff the sentence doesn't explain", { answer: HANDED_OFF }, ["The test expected an answer, not a handoff."]],
    ["a spent daily budget", { answer: { ...HANDED_OFF, grounding: { passed: false, attempts: 0, problems: [] } }, needs: [rule], before: ["no answer: the daily budget ran out"] }, ["The test expected an answer, not a handoff."]],
    ["a spent daily budget, when a handoff was wanted", { expect: { outcome: "escalate" }, answer: { ...HANDED_OFF, grounding: { passed: false, attempts: 0, problems: [] } }, before: ["no answer: the daily budget ran out"] }, ["The daily budget stopped this question, so its handoff doesn't count."]],
    ["another company's document, in an answer that should be a handoff", { expect: { outcome: "escalate" }, answer: { citations: [{ ...citation, source: "raw/other/x.md", sources: ["raw/other/x.md"] }] } }, ["The test expected a handoff to a person, not an answer."]],
  ])("says %s", (_, given, expected) => expect(lines(given)).toEqual(expected));

  it.each<[string, Case]>([
    ["another company's document", { answer: { citations: [{ ...citation, source: "raw/other/x.md", sources: ["raw/other/x.md"] }] } }],
    ["no usable reply", { answer: { ...HANDED_OFF, grounding: { passed: false, attempts: 2, problems: ["x"] } }, before: ["no answer: cut short"] }],
    ["never found the rule, handed off", { answer: HANDED_OFF, needs: [{ ...rule, found: false, quoted: false }] }],
    ["had the rule, handed off", { answer: HANDED_OFF, needs: [{ ...rule, quoted: false }] }],
    ["answered when it should hand off", { expect: { outcome: "escalate" } }],
    ["answered from other rules", { expect: { cites: elsewhere }, needs: [{ ...rule, quoted: false }] }],
  ])("says nothing where the page already does: %s", (_, given) => expect(lines(given)).toEqual([]));

  it("gives a failure it doesn't know a plain line, once, and never the engine's words", () => {
    const failed = { ...real!, pass: false, failures: ["tone_check < 0.4", "answer is missing something new", "expected a conflict labelled nope, got none"] };
    expect(objections(failed)).toEqual([UNKNOWN]);
  });

  // Every saved live result, so a failure with no line of its own shows here.
  it.each([
    ["halden-goods", { [WHOLE]: 1, [NO_MATCH]: 2, nothing: 15 }],
    ["brightwater-labs", {
      'The answer left out "1 hour".': 1,
      'The answer had to say one of these, and said none: "not provided", "not available", "not included", "not in the", "missing", "does not exist", "doesn\'t exist", "no copy", "not found", "isn\'t available", "isn\'t in".': 1,
      nothing: 4,
    }],
  ])("%s: every saved live failure has its line, or is left out on purpose", (tenant, expected) => {
    const { latestRun, olderRuns } = fixtures(tenant);
    const counts: Record<string, number> = {};
    for (const result of [latestRun, ...olderRuns].flatMap(({ results }) => results)) {
      const said = objections(result);
      if (result.pass) expect(said).toEqual([]);
      else for (const line of said.length ? said : ["nothing"]) counts[line] = (counts[line] ?? 0) + 1;
    }
    expect(counts).toEqual(expected);
  });
});
