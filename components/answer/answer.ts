/**
 * The answer card's plain logic (docs/specs/s4a-answer-card.md): what each part
 * of an answer says, worked out from the answer itself. No React, no fetching.
 */
import type { Answer, OpenConflict } from "../../lib/kb/types.ts";

const OLD_POLICY_DAYS = 365;
const MS_PER_DAY = 86_400_000;
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** "2026-01-10" as "January 10, 2026". */
export function longDate(day: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(utc(day));
}

/** The date line: "As of today, November 22, 2026 (UTC)" for today, "As of January 10, 2026" for any other day, past or future. */
export function asOfLabel(asOf: string, today: string): string {
  return asOf === today ? `As of today, ${longDate(today)} (UTC)` : `As of ${longDate(asOf)}`;
}

/** "halden-goods/clauses/returns-window@v2" as "Returns window, version 2". */
export function clauseName(id: string): string {
  const [slug = id, version] = (id.split("/").pop() ?? id).split("@v");
  const name = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll("-", " ");
  return version ? `${name}, version ${version}` : name;
}

/** The day a clause's current version took effect, and its age on the as-of date, as one sentence. */
export function policyAge(effectiveFrom: string, asOf: string): { text: string; old: boolean } {
  const days = Math.round((utc(asOf) - utc(effectiveFrom)) / MS_PER_DAY);
  const date = longDate(effectiveFrom);
  const old = days > OLD_POLICY_DAYS;
  if (days === 0) return { text: `Last updated ${date}, the day this answer is for`, old };
  if (days === 1) return { text: `Last updated ${date}, 1 day old`, old };
  return { text: `${old ? "Old policy: last" : "Last"} updated ${date}, ${days} days old`, old };
}

/**
 * The conflicts an answer lists, by how much of each it cites. A listed conflict
 * is always in one of the two, so it can never go unmarked. One that a cited
 * answer from a person settles is left out: that quote says so itself.
 */
export function conflictMarkers({ conflicts: listed, citations }: Pick<Answer, "conflicts" | "citations">) {
  const cited = new Set(citations.map((c) => c.clause_id));
  const conflicts = listed.filter(({ settled_by }) => !settled_by || !cited.has(settled_by));
  const bothSidesCited = (conflict: OpenConflict) => new Set(conflict.between.filter((id) => cited.has(id))).size > 1;
  return {
    "Sources disagree": conflicts.filter((conflict) => bothSidesCited(conflict)),
    "Another source disagrees": conflicts.filter((conflict) => !bothSidesCited(conflict)),
  };
}

/** A conflict's title up to its first colon, or the whole title when it has none. */
export function conflictShortName(title: string): string {
  return title.split(":")[0]!.trim();
}

/** The short names of the listed conflicts a clause is in, in the answer's order. */
export function conflictNames(clauseId: string, conflicts: readonly OpenConflict[]): string[] {
  return conflicts.filter((conflict) => conflict.between.includes(clauseId)).map((conflict) => conflictShortName(conflict.title));
}

/** "4 quotes from 1 source", "2 sources, they disagree" or "Settled by a person, two documents still disagree". */
export function sourcesLine({ conflicts, citations }: Pick<Answer, "conflicts" | "citations">): string {
  const documents = new Set(citations.map(({ source }) => source.split("#")[0])).size;
  const sources = `${documents} ${documents === 1 ? "source" : "sources"}`;
  const count = citations.length > documents ? `${citations.length} quotes from ${sources}` : sources;
  const { "Sources disagree": disagree, "Another source disagrees": another } = conflictMarkers({ conflicts, citations });
  if (disagree.length > 0) return `${count}, ${citations.every(({ clause_id }) => disagree.some(({ between }) => between.includes(clause_id))) ? "they" : "some"} disagree`;
  if (another.length > 0) return `${count}, another source disagrees`;
  if (conflicts.length === 0) return count;
  const settled = conflicts.length === 1 ? stillDisagree(conflicts[0]!) : "Documents still disagree";
  return `Settled by a person, ${settled.charAt(0).toLowerCase()}${settled.slice(1)}`;
}

/** Above a quote: a person's answer from Review is a source file whose name starts with "answer-". */
export const quotedFrom = (path = "") => (path.split("/").pop()!.startsWith("answer-") ? "Answered by a person" : "Quoted from source");

/** Above the documents a person's answer settled. */
export const stillDisagree = ({ between }: Pick<OpenConflict, "between">) => `${between.length === 2 ? "Two" : between.length} documents still disagree`;

/** The grounding check's result and how many attempts it took. */
export function groundingText({ passed, attempts }: Pick<Answer["grounding"], "passed" | "attempts">): string {
  if (attempts === 0) return "Not checked";
  return `${passed ? "Passed" : "Failed"}, ${attempts === 1 ? "1 attempt" : `${attempts} attempts`}`;
}

/** Why the responder handed a question to a person. */
export const ESCALATION_TITLES = {
  noClause: "No clause settles this question",
  failedCheck: "The answer failed its grounding check",
  dailyBudget: "The daily budget is used up",
  notInDemo: "This question isn't in the demo",
};

/** The first one, in a person's own company. It is true when nothing covers the question and when the documents disagree, which the engine doesn't tell apart. */
export const NOT_SETTLED = "Your documents don't settle this";

/**
 * An answer has no field for its cause, so this reads how engine/respond.ts and
 * lib/kb/demo.ts leave each case: a draft that failed its check keeps its
 * problems, and a spent budget stops before there is a draft to check.
 */
export function escalationCause({ provider, grounding }: Pick<Answer, "provider" | "grounding">): keyof typeof ESCALATION_TITLES {
  if (provider === "replay") return "notInDemo";
  if (grounding.passed) return "noClause";
  return grounding.problems.length > 0 ? "failedCheck" : "dailyBudget";
}

/** Only a "no clause" reason comes from the model, when it was asked at all, and the mock provider isn't one. */
export function modelWroteReason(answer: Pick<Answer, "provider" | "grounding" | "escalate_reason">): boolean {
  return escalationCause(answer) === "noClause" && answer.provider !== "mock" && answer.grounding.attempts > 0 && Boolean(answer.escalate_reason);
}

/** The escalation's reason, or Canon's own words when none was given. */
export function escalationReason({ escalate_reason }: Pick<Answer, "escalate_reason">): string {
  return escalate_reason || "No reason was given. A person needs to look at this one.";
}

/** What "Copy for a person" puts on the clipboard. */
export function handoffText(answer: Pick<Answer, "question" | "as_of" | "escalate_reason">): string {
  return `Question: ${answer.question}\nAs of: ${longDate(answer.as_of)}\nReason: ${escalationReason(answer)}`;
}
