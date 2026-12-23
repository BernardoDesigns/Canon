/**
 * Why a question passed or failed, in one sentence (the table in docs/specs/s8-eval-question.md). It blames the search or the
 * answer only when the saved run shows which. No React, no fetching.
 */
import { escalationCause } from "../answer/answer.ts";
import type { Result } from "./evals.ts";

export const SENTENCES = {
  leak: "Canon quoted another company's document.",
  noReply: "The model didn't send a usable reply, so Canon handed off to a person.",
  rightHandoff: "The documents don't cover this, so Canon handed off to a person, as it should.",
  fineHandoff: "Canon handed off to a person. An answer would have been fine too.",
  rightRule: "Canon found the right rule and answered from it.",
  passed: "Canon's answer passed this test.",
  shouldHandOff: "The documents don't cover this, but Canon answered anyway.",
  noRule: "Canon answered, but what it said didn't pass this test.",
  handoffFailed: "Canon handed off to a person, but what it said didn't pass this test.",
  testChanged: "This test has changed since the run, so Canon can't tell what went wrong.",
  missedHandedOff: "Canon never found the rule that answers this, so it handed off to a person.",
  missedAnswered: "Canon never found the rule that answers this, and answered from other rules.",
  foundSome: "Canon found only some of the rules that answer this.",
  quoteCheck: "Canon had the right rule, but couldn't back its answer with an exact quote, so it handed off to a person.",
  hadItHandedOff: "Canon had the right rule in front of it, and still handed off to a person.",
  hadItAnswered: "Canon had the right rule in front of it, but answered from other rules.",
  quotedIt: "Canon had the right rule and quoted it, but the answer didn't pass this test.",
} as const;
export type Reason = keyof typeof SENTENCES;

/** How the question went up to this run, over the live runs that asked it. */
export function history({ pass, trace }: Result): string {
  const earlier = trace?.earlier ?? [];
  const runs = earlier.length + 1;
  const wrongBefore = earlier.filter((passed) => !passed).length;
  if (!earlier.length) return "First run with this question.";
  if (pass) return wrongBefore ? `Right this time. Wrong in ${wrongBefore} earlier run${wrongBefore === 1 ? "" : "s"}.` : `Right in all ${runs} runs so far.`;
  if (wrongBefore === earlier.length) return `Wrong in all ${runs} runs so far.`;
  return earlier.at(-1) ? "It was right in the run before." : `Wrong in ${wrongBefore + 1} of ${runs} runs so far.`;
}

/** The first line of the table that fits. */
export function reasonFor({ pass, expected, failures, answer, trace }: Result): Reason {
  const failed = (start: string) => failures.some((failure) => failure.startsWith(start));
  const { escalate } = answer;
  const needs = trace?.needs ?? [];
  // How many of the rules the test names have to be there.
  const enough = trace?.needs_all ? needs.length : 1;
  const [inForce, found, quoted] = (["in_force", "found", "quoted"] as const).map((what) => needs.filter((rule) => rule[what]).length) as [number, number, number];
  const other = escalate ? "handoffFailed" : "noRule";

  if (failed("LEAK")) return "leak";
  // A spent budget stops Canon, often before the model is asked, so the model isn't blamed.
  if (escalate && escalationCause(answer) === "dailyBudget") return "handoffFailed";
  if (failed("no answer:")) return "noReply";
  if (pass && escalate) return expected === "escalate" ? "rightHandoff" : "fineHandoff";
  if (pass) return needs.length > 0 && quoted >= enough ? "rightRule" : "passed";
  if (expected === "escalate" && !escalate) return "shouldHandOff";
  if (trace?.changed) return "testChanged";
  if (!needs.length) return other;
  if (inForce < enough) return "testChanged";
  if (!found) return escalate ? "missedHandedOff" : "missedAnswered";
  if (found < enough) return "foundSome";
  if (escalate) return !answer.grounding.passed ? "quoteCheck" : failed("expected an answer") ? "hadItHandedOff" : other;
  if (quoted >= enough) return "quotedIt";
  // It quoted one of the rules it needed, so "answered from other rules" would be wrong.
  return quoted ? other : "hadItAnswered";
}
