/**
 * Refund timing, once a person has settled it. Made up: nobody has answered this for Halden, so no recorded answer or
 * page holds it. Shared by the answer card, clause page, Wiki and Graph view stories. Not a story file.
 */
import type { ClauseView, TitledAnswer } from "../lib/kb/types.ts";
import { recordedAnswer } from "./recordedOn.ts";

const DAY = "2026-12-23";
export const SETTLED_BY = "halden-goods/clauses/refund-timing-answer@v1";
const WORDS = "Refunds take 10 business days from the day we receive your return.";
const SOURCE = "raw/halden-goods/2026-12-23/answer-refund-timing.md";
const recorded = recordedAnswer("halden-goods", "How long does it take to get my refund after you receive my return?", DAY);

export const settledAnswer: TitledAnswer = {
  ...recorded,
  answer: "Refunds take 10 business days from the day your return is received.",
  confidence: "high",
  conflicts: recorded.conflicts.map((conflict) => ({ ...conflict, settled_by: SETTLED_BY })),
  citations: [{ ...recorded.citations[0]!, clause_id: SETTLED_BY, quote: WORDS, source: SOURCE, effective_from: DAY }],
  clause_titles: {
    [SETTLED_BY]: "Refund timing (a person's answer)",
    "halden-goods/clauses/refund-timing-terms@v1": "Refund timing (Terms of Service)",
    "halden-goods/clauses/refund-timing-shipping@v1": "Refund timing (shipping page)",
  },
};

/** A document's clause, or a list's rule, once its disagreement is settled. Any other is left as it is. */
export const settle = <T extends ClauseView>(view: T): T => (view.conflict?.startsWith("Refund timing") ? { ...view, settled_by: SETTLED_BY } : view);

/** The page of the person's answer itself, made from a document's. */
export const asAnswer = (view: ClauseView): ClauseView => ({
  ...settle(view),
  id: SETTLED_BY,
  title: "Refund timing (a person's answer)",
  quote: WORDS,
  summary: "Refunds take 10 business days, counted from the day the return is received.",
  effective_from: DAY,
  sources: [{ path: SOURCE, title: "A person's answer: refund timing" }],
});
