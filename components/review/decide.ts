/**
 * What a person can decide about an open question, what the form says about it (docs/specs/s6a-decide.md), and how a
 * decision is sent and read back (docs/specs/s6b-save-decisions.md). No React, no saving.
 */
import type { Decision, OpenQuestion, QuestionReviewInput } from "../../lib/kb/types.ts";
import { MAX_NOTE_CHARS, MAX_OVERRIDE_CHARS } from "../../lib/kb/validate.ts";

/** One decision. `source` is the path of the document that is right, and `answer` is the person's own words. */
export type Decided = { why: string } & ({ outcome: "source"; source: string } | { outcome: "answer"; answer: string } | { outcome: "close" });

/** A decision that was kept: who made it, and when (ISO). */
export type Settled = Decided & { by: string; at: string };

/** What the form holds. `pick` is "answer", "close" or the path of a document. */
export type Draft = { pick: string; answer: string; why: string };
export const EMPTY: Draft = { pick: "", answer: "", why: "" };

/** The choices, in order. Only sources that disagree can have a right one. */
export const choicesOf = ({ kind, sources }: OpenQuestion): { value: string; label: string }[] => [
  ...(kind === "conflict" ? sources.map(({ path, title }) => ({ value: path, label: `${title} is right` })) : []),
  { value: "answer", label: "I'll write the answer" },
  { value: "close", label: "Close it without an answer" },
];

export type Problems = { pick?: string; answer?: string; why?: string };

const tooLong = (text: string, max: number) => (text.trim().length > max ? `Use ${max.toLocaleString("en-US")} characters or fewer.` : undefined);

/** What has to change before the draft can be saved. Empty when nothing does. */
export function problemsOf({ pick, answer, why }: Draft): Problems {
  const problems: Problems = {
    pick: pick ? undefined : "Pick what settles it.",
    answer: pick !== "answer" ? undefined : answer.trim() ? tooLong(answer, MAX_OVERRIDE_CHARS) : "Write the answer.",
    why: pick === "close" && !why.trim() ? "Say why it can be closed." : tooLong(why, MAX_NOTE_CHARS),
  };
  return Object.fromEntries(Object.entries(problems).filter(([, problem]) => problem));
}

/** The decision a draft makes. Only for one with no problems. An answer typed and then not picked is left out. */
export function decidedOf({ pick, answer, why }: Draft): Decided {
  const reason = { why: why.trim() };
  if (pick === "answer") return { ...reason, outcome: "answer", answer: answer.trim() };
  return pick === "close" ? { ...reason, outcome: "close" } : { ...reason, outcome: "source", source: pick };
}

/** The draft to change a decision from. */
export const draftOf = (d: Decided): Draft => ({ pick: d.outcome === "source" ? d.source : d.outcome, answer: d.outcome === "answer" ? d.answer : "", why: d.why });

/** The decision in words. */
export function saidOf(d: Decided, { sources }: OpenQuestion): string {
  if (d.outcome === "answer") return d.answer;
  return d.outcome === "close" ? "Closed without an answer" : `${sources.find(({ path }) => path === d.source)?.title ?? d.source} is right`;
}

/** The decision as the server takes it. */
export const inputOf = (question: string, d: Decided): QuestionReviewInput => ({
  question,
  outcome: d.outcome,
  source: d.outcome === "source" ? d.source : null,
  answer: d.outcome === "answer" ? d.answer : null,
  note: d.why || null,
});

/** A kept decision as the page shows it, or undefined for one about a wiki page. */
export function settledOf(d: Decision): Settled | undefined {
  if (!("question" in d)) return undefined;
  const kept = { why: d.note ?? "", by: d.reviewer, at: d.at };
  if (d.outcome === "source") return { ...kept, outcome: "source", source: d.source ?? "" };
  return d.outcome === "answer" ? { ...kept, outcome: "answer", answer: d.answer ?? "" } : { ...kept, outcome: "close" };
}

/** An open question, with what settled it once something has. */
export type Asked = OpenQuestion & { settled?: Settled };

/** Each question with its last decision. They come oldest first. */
export const withDecisions = (questions: OpenQuestion[], decisions: Decision[]): Asked[] =>
  questions.map((q) => {
    const last = decisions.findLast((d) => "question" in d && d.question === q.id);
    return last ? { ...q, settled: settledOf(last) } : q;
  });
