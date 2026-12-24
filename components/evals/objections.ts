/**
 * What the test objected to, in plain words made from a result's saved `failures` (the strings `score` in engine/eval-run.ts
 * writes). It leaves out what the page's large sentence, or the reason for a handoff, already says. No React, no fetching.
 */
import { CONFLICT_READING } from "../clause/clause.ts";
import type { Result } from "./evals.ts";
import { reasonFor, type Reason } from "./reasons.ts";

export const UNKNOWN = "The test found a problem this page can't name.";

/** The sentences that already say a line, so it isn't said twice. */
const SAID = {
  handedOff: ["missedHandedOff", "hadItHandedOff", "quoteCheck", "noReply"],
  answered: ["shouldHandOff"],
  otherRules: ["missedAnswered", "hadItAnswered"],
} satisfies Record<string, Reason[]>;

/** A line for one failure, or null when the page already says it. */
function objection(failure: string, reason: Reason, { answer: { escalate, citations }, expected, trace }: Result): string | null {
  const unlessSaid = (said: readonly Reason[], line: string) => (said.includes(reason) ? null : line);
  const words = (pattern: RegExp) => pattern.exec(failure)?.[1];

  // The large sentence always says it.
  if (failure.startsWith("LEAK: ")) return null;
  // A spent budget fails even a test that wanted a handoff. Otherwise the page, or the next failure, says it.
  if (failure.startsWith("no answer: ")) return reason === "handoffFailed" && expected !== "answer" ? "The daily budget stopped this question, so its handoff doesn't count." : null;
  if (failure.startsWith("expected an answer, got an escalation")) return unlessSaid(SAID.handedOff, "The test expected an answer, not a handoff.");
  if (failure === "expected an escalation, got an answer") return unlessSaid(SAID.answered, "The test expected a handoff to a person, not an answer.");
  if (failure === "doesn't cite an expected clause") {
    // With the whole rule quoted, only the document can be wrong. A part of it may not be the part the test looked for, and a
    // test that has changed may have looked for another rule.
    const whole = !trace?.changed && trace?.needs.some((rule) => citations.some((c) => c.clause_id === rule.id && c.quote.includes(rule.quote)));
    return unlessSaid(SAID.otherRules, whole ? "Canon quoted the right words, but not from the document the test looked for." : "No quote matched both the words and the document the test looked for.");
  }
  if (failure === "must cite every expected source when answering") return unlessSaid(SAID.otherRules, "The test looked for a quote from every rule it names, and at least one was missing or came from another document.");
  if (failure === "grounding failed") return "The answer failed its quote check.";

  const missing = words(/^answer is missing (".*")$/s);
  if (missing) return `The answer left out ${missing}.`;
  const noneOf = words(/^answer is missing one of (".*")$/s);
  if (noneOf) return `The answer had to say one of these, and said none: ${noneOf}.`;
  const said = words(/^answer includes forbidden (".*")$/s);
  if (said) return `The ${escalate ? "reason for the handoff" : "answer"} said ${said}, which the test doesn't allow.`;
  const quoted = words(/^a citation includes forbidden (".*")$/s);
  if (quoted) return `A quote included ${quoted}, which the test doesn't allow.`;

  const [, wanted, got] = /^expected a conflict labelled (\S+), got (.+)$/.exec(failure) ?? [];
  const tag = (kind: string) => (Object.hasOwn(CONFLICT_READING, kind) ? `"${CONFLICT_READING[kind as keyof typeof CONFLICT_READING].tag}"` : null);
  if (wanted && got && tag(wanted)) {
    // The labels come from what was quoted, so nothing is said about the answer's own words.
    if (got === "none") return `The test expected a quote from a disagreement labelled ${tag(wanted)}, and there was none.`;
    const others = [...new Set(got.split(", "))].filter((kind) => kind !== wanted).map(tag);
    return `The test expected only disagreements labelled ${tag(wanted)}${others.length && others.every(Boolean) ? `, but one is labelled ${others.join(" and one ")}` : ""}.`;
  }
  return UNKNOWN;
}

/** Every line, each said once. Empty when the test passed, or the page already says it all. */
export function objections(result: Result): string[] {
  const reason = reasonFor(result);
  const lines = result.failures.map((failure) => objection(failure, reason, result));
  return [...new Set(lines.filter((line) => line !== null))];
}
