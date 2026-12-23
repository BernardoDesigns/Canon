import type { Question } from "./evals.ts";
import type { EvalRun, QuestionResult } from "./eval-run.ts";

/**
 * The one score a company's evals lead with (docs/specs/s7-eval-score.md). Pure and browser-safe.
 *
 * Only live runs get one: the mock can't choose to hand off, so its runs can't measure missed handoffs.
 */
export interface EvalScore {
  /** `answered_right` minus `missed_handoffs`. Can go below zero. */
  score: number;
  /** Of the questions Canon should answer, the percent that passed, rounded. */
  answered_right: number;
  /** Of the questions Canon should hand off, the percent it answered instead, rounded. */
  missed_handoffs: number;
  /** How far the score moved since the live run before, on the questions both asked. Null on the first run. */
  moved: number | null;
  /** Questions the live run before didn't ask, or asked under another rule. 0 on the first run. */
  added: number;
}

export type Expected = Question["expect"]["outcome"];
/** What each question should do today, by question id. */
export type ExpectedById = ReadonlyMap<string, Expected>;

export const isLive = (run: Pick<EvalRun, "provider">) => run.provider !== "mock";

/** A run whose results all say what their question should have done. Runs saved before S7 don't, so today's set fills them in. */
export function withExpected(run: EvalRun, today: ExpectedById): EvalRun {
  return {
    ...run,
    results: run.results.map((r) => {
      const expected = r.expected ?? today.get(r.id);
      return expected ? { ...r, expected } : r;
    }),
  };
}

const percent = (part: number, all: number) => (all ? Math.round((part / all) * 100) : 0);

/** Null when no question should be answered, because there is nothing to score. */
function points(results: readonly QuestionResult[]): Omit<EvalScore, "moved" | "added"> | null {
  const toAnswer = results.filter((r) => r.expected === "answer");
  const toHandOff = results.filter((r) => r.expected === "escalate");
  if (!toAnswer.length) return null;
  const answered_right = percent(toAnswer.filter((r) => r.pass).length, toAnswer.length);
  const missed_handoffs = percent(toHandOff.filter((r) => !r.answer.escalate).length, toHandOff.length);
  return { score: answered_right - missed_handoffs, answered_right, missed_handoffs };
}

const sameQuestion = (a: QuestionResult, b: QuestionResult) =>
  a.id === b.id && a.question === b.question && a.expected === b.expected;

/** This run's score. `before` is the live run before it, or null. Both need `withExpected` first. */
export function scoreRun(run: EvalRun, before: EvalRun | null): EvalScore | null {
  const now = points(run.results);
  if (!isLive(run) || !now) return null;
  if (!before) return { ...now, moved: null, added: 0 };
  const shared = run.results.filter((r) => before.results.some((b) => sameQuestion(r, b)));
  const then = points(before.results.filter((b) => shared.some((r) => sameQuestion(r, b))));
  const again = points(shared);
  return { ...now, moved: then && again ? again.score - then.score : null, added: run.results.length - shared.length };
}
