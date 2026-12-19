/**
 * What the live Ask page says and counts (docs/specs/s4b-2a-live-asking.md). No
 * React, no fetching.
 */

/** The server's cap. tests/app/live.test.ts checks it against `MAX_QUESTION_CHARS` in lib/kb/validate.ts. */
export const MAX_QUESTION = 1000;
export const COUNT_FROM = 900;
export const STILL_WORKING_MS = 10_000;
/** How long a failure's alert waits after the focus moves, so that the focus is heard in full first. */
export const FOCUS_SETTLES_MS = 500;
const NAME_MAX = 80;

export const ASKING = "Asking…";
export const STILL_WORKING =
  "Still working. An answer can take about two minutes. Your question is already counted, so asking again won't speed it up.";
export const UNCHANGED = "Change the question or date to ask again.";
export const ASK_AGAIN_NOW = "You can ask again now.";

/** UTF-16 code units of the raw value, before trimming and without normalizing: the way lib/kb/validate.ts counts. */
export const countOf = (value: string): number => value.length;

const formatted = (n: number) => n.toLocaleString("en-US");

/** "950 of 1,000 characters". */
export const countText = (count: number): string => `${formatted(count)} of ${formatted(MAX_QUESTION)} characters`;

/** What the count says past the limit: how many to cut. */
export function overText(count: number): string {
  const over = count - MAX_QUESTION;
  return `${countText(count)}. Remove ${formatted(over)} ${over === 1 ? "character" : "characters"} to ask.`;
}

export const BACK_UNDER = "Back under the limit.";
export const OVER_LIMIT = `The question was over the ${formatted(MAX_QUESTION)} character limit.`;
export const BAD_DATE = "That isn't a date as mm/dd/yyyy. Type it that way, pick a day, or clear it to ask as of today.";

/** "Answer to: <question>", the question cut at the last word break before 80, or at 80 when it has none. */
export function answerName(question: string): string {
  const text = question.trim().replace(/\s+/g, " ");
  if (text.length <= NAME_MAX) return `Answer to: ${text}`;
  const head = text.slice(0, NAME_MAX);
  const space = head.lastIndexOf(" ");
  let cut = text[NAME_MAX] === " " || space < 1 ? head : head.slice(0, space);
  // Never half of an emoji.
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return `Answer to: ${cut.trimEnd()}…`;
}

/** YYYY-MM-DD of a picked day. The picker hands over a local date. */
export function dayOf(picked: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${picked.getFullYear()}-${two(picked.getMonth() + 1)}-${two(picked.getDate())}`;
}
