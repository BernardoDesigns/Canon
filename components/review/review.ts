/**
 * What the Review page says (docs/specs/s5-review-list.md): the reasons a question is open, the counts, and the
 * address of each step. No React, no fetching.
 */
import type { OpenQuestion } from "../../lib/kb/types.ts";
import { sectionHref } from "../shell/sections.ts";
import type { Asked } from "./decide.ts";

type Kind = OpenQuestion["kind"];

/** In the order their cards stand. */
export const REASONS: Record<Kind, { name: string; means: string }> = {
  conflict: { name: "Sources disagree", means: "Two documents say different things." },
  "missing-source": { name: "Missing document", means: "A document mentions another one Canon doesn't have." },
  "planted-instructions": { name: "Hidden AI instructions", means: "A document has text aimed at an AI. Canon didn't follow it." },
  gap: { name: "Not covered", means: "No document answers this." },
};

export type Reason = { kind: Kind; questions: Asked[] };

/** The reasons that have a question, each with its questions in the order they were filed. */
export const reasonsOf = (questions: Asked[]): Reason[] =>
  (Object.keys(REASONS) as Kind[]).map((kind) => ({ kind, questions: questions.filter((q) => q.kind === kind) })).filter((r) => r.questions.length > 0);

export const countOfOpen = (n: number) => (n === 1 ? "1 open question" : `${n} open questions`);
export const ownerOf = (question: OpenQuestion) => (question.owner === "unassigned" ? "No owner" : question.owner);

/** Why this copy of Canon can't save a decision, when it can't: it is the read-only demo, or it is on a server. */
export type Closed = "demo" | "hosted" | "own";
export const CLOSED: Record<Closed, string> = {
  demo: "This demo is read-only. Decisions are made in a local copy of Canon.",
  hosted: "Decisions are made in a local copy of Canon, not here.",
  own: "Settling a question works in the two example companies for now.",
};

/** Which step the address asks for. A question brings its own reason. */
export type Place = { reason?: string; question?: string };

export function reviewHref(company: string, { reason, question }: Place = {}): string {
  const to = question ? `?question=${encodeURIComponent(question)}` : reason ? `?reason=${encodeURIComponent(reason)}` : "";
  return sectionHref(company, "review") + to;
}
