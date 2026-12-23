/**
 * Refund timing, which a person settled in Review on December 23, 2026. The answer and the pages are the recorded ones.
 * `unsettle` gives a page as it was before that, for the stories of a disagreement nobody has settled. Not a story file.
 */
import { clauseTitles } from "../lib/kb/clause.ts";
import { fixtures } from "../lib/kb/fixtures/index.ts";
import type { ClauseView, TitledAnswer } from "../lib/kb/types.ts";
import { recordedAnswer } from "./recordedOn.ts";

const HALDEN = "halden-goods";
const recorded = recordedAnswer(HALDEN, "How long does it take to get my refund after you receive my return?", "2026-12-23");

export const settledAnswer: TitledAnswer = { ...recorded, clause_titles: clauseTitles(fixtures(HALDEN).index.pages, recorded) };

/** A clause, or a list's rule, as it was before a person settled its disagreement. */
export const unsettle = <T extends ClauseView>(view: T): T => ({ ...view, settled_by: null });

/** A list of rules as it was before that: the person's answer isn't in it, and the two documents just disagree. */
export const beforeAnswer = <T extends ClauseView>(rules: T[]): T[] => rules.filter(({ id }) => !id.endsWith("/refund-timing-answer@v1")).map(unsettle);
