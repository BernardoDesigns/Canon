/**
 * What the Evals page says (docs/specs/s7-eval-score.md): how the score moved, what happened to each question, and the
 * address of each view. No React, no fetching.
 */
import type { EvalRun, EvalRunSummary, EvalScore } from "../../lib/kb/types.ts";
import { sectionHref } from "../shell/sections.ts";
import { reasonFor } from "./reasons.ts";

export type ScoredRun = EvalRunSummary & { score: EvalScore };
export type Result = EvalRun["results"][number];

/** The runs with a score, oldest first. */
export const scoredRuns = (runs: readonly EvalRunSummary[]): ScoredRun[] =>
  runs.filter((run): run is ScoredRun => run.score !== null).sort((a, b) => a.started.localeCompare(b.started));

const date = (at: string, style: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...style }).format(new Date(at)).replace(/\s/g, " ");
/** "Dec 23, 4:02 PM". The time tells runs from the same day apart. */
export const shortWhen = (at: string) => date(at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/** "December 23, 2026, 4:02 PM UTC". */
export const longWhen = (at: string) => `${date(at, { dateStyle: "long" })}, ${date(at, { timeStyle: "short" })} UTC`;

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;
export const newQuestions = (added: number) => count(added, "new question");

/** How the score moved since the run before, and whether that is a slip. */
export function movedWords({ moved }: EvalScore, first: boolean): { words: string; down: boolean } {
  if (first) return { words: "First run, so there's nothing to compare yet.", down: false };
  if (moved === null) return { words: "It shares no questions with the run before, so they can't be compared.", down: false };
  if (moved === 0) return { words: "Same as the run before.", down: false };
  return { words: `${moved > 0 ? "Up" : "Down"} ${count(Math.abs(moved), "point")} since the run before.`, down: moved < 0 };
}

/** What happened to a question, in plain words. */
export function happened(result: Result): string {
  const { pass, expected, answer: { escalate }, failures } = result;
  const failed = (start: string) => failures.some((failure) => failure.startsWith(start));
  if (failed("LEAK")) return "Used another company's documents.";
  if (pass && expected === "answer_or_escalate") return escalate ? "Handed off to a person. An answer would have been fine too." : "Answered right. A handoff would have been fine too.";
  if (pass) return escalate ? "Handed off to a person, as it should." : "Answered right.";
  if (failed("expected an answer")) return "Handed off to a person. It should have answered.";
  if (failed("expected an escalation")) return "Answered. It should have handed off to a person.";
  if (failed("doesn't cite") || failed("must cite")) {
    // It may have quoted other words of the right rule, or the same rule from an older document.
    return reasonFor(result) === "quotedIt" ? "Quoted the right clause, but didn't pass this test." : "Answered, but didn't quote the right clause.";
  }
  if (failed("answer is missing")) return `${escalate ? "Handed off to a person" : "Answered"}, but left something out.`;
  return `${escalate ? "Handed off to a person" : "Answered"}, but got something wrong.`;
}

/** The day most of a run's questions were asked for. The page says it once, and marks only the questions about another day. */
export function usualDay(results: readonly Result[]): string | undefined {
  const times = (day: string) => results.filter((r) => r.as_of === day).length;
  return [...new Set(results.map((r) => r.as_of))].sort((a, b) => times(b) - times(a))[0];
}

/** Wrong ones first, then in the order they were asked. */
export const wrongFirst = (results: readonly Result[]) => [...results].sort((a, b) => Number(a.pass) - Number(b.pass));

/** What the address asks for: a run, and whether its questions are open, or one of them. Without a run it is the latest. */
export type Place = { run?: string; questions?: boolean; question?: string };

export function evalsHref(company: string, { run, questions, question }: Place = {}): string {
  const query = new URLSearchParams({ ...(run && { run }), ...(question ? { question } : questions && { show: "questions" }) }).toString();
  return sectionHref(company, "evals") + (query && `?${query}`);
}

export const placeOf = (query: URLSearchParams): Place => ({ run: query.get("run") ?? undefined, questions: query.get("show") === "questions", question: query.get("question") ?? undefined });
