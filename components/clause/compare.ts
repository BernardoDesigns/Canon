/**
 * The other wording on the clause page (docs/specs/s1b-2-clause-comparison.md): its label and which words of a
 * quote are marked. No React. A mark only wraps the quote's own characters, so joining the runs gives the quote back.
 */
import type { ClauseView } from "../../lib/kb/types.ts";
import { longDate, quotedFrom } from "../answer/answer.ts";

export type Run = { text: string; marked: boolean };
type Other = NonNullable<ClauseView["other"]>;

/** "Earlier version, until March 1, 2026", "Newer version, from ...", "Another source" or, for a person's own words, "Answered by a person". */
export function wordingLabel(other: Other): string {
  if (other.relation === "disagrees") return quotedFrom(other.sources[0]?.path) === "Answered by a person" ? "Answered by a person" : "Another source";
  if (other.relation === "newer") return `Newer version, from ${longDate(other.effective_from)}`;
  return other.effective_to ? `Earlier version, until ${longDate(other.effective_to)}` : "Earlier version";
}

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");

/** One alignment of two sentences, word by word: which words of each are not in the other (a longest common run). */
function align(a: string[], b: string[]): [boolean[], boolean[]] {
  const rest = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      rest[i]![j] = bare(a[i]!) === bare(b[j]!) ? rest[i + 1]![j + 1]! + 1 : Math.max(rest[i + 1]![j]!, rest[i]![j + 1]!);
  const outA = a.map(() => true);
  const outB = b.map(() => true);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (bare(a[i]!) === bare(b[j]!)) {
      outA[i] = false;
      outB[j] = false;
      i++;
      j++;
    } else if (rest[i + 1]![j]! >= rest[i]![j + 1]!) i++;
    else j++;
  }
  return [outA, outB];
}

/** The words of `text`, each with the space after it, so that the runs join back to exactly the quote. */
const wordsOf = (text: string) => text.match(/\S+\s*/g) ?? [];

/** `text` in runs, the words flagged marked. The space after a marked word stays outside its mark. */
function runsOf(text: string, flags: boolean[]): Run[] {
  const runs: Run[] = [];
  wordsOf(text).forEach((word, i) => {
    const last = runs.at(-1);
    if (last && last.marked === flags[i]) last.text += word;
    else runs.push({ text: word, marked: Boolean(flags[i]) });
  });
  return runs.flatMap((run) => {
    const kept = run.text.trimEnd();
    return run.marked && kept.length < run.text.length ? [{ text: kept, marked: true }, { text: run.text.slice(kept.length), marked: false }] : [run];
  });
}

/** The conflict's title ("Refund timing: 10 business days vs 5 days") names two values. The one this quote holds, as runs. */
function valueRuns(text: string, conflict: string | null): Run[] {
  const value = conflict?.split(":").slice(1).join(":").split(" vs ").map((v) => v.trim()).find((v) => v && text.includes(v));
  if (!value) return [{ text, marked: false }];
  const at = text.indexOf(value);
  return [
    { text: text.slice(0, at), marked: false },
    { text: value, marked: true },
    { text: text.slice(at + value.length), marked: false },
  ].filter((run) => run.text);
}

/**
 * Both quotes in runs, the differing ones marked. Between two versions the two sides come from one alignment, so a
 * word marked in one has its counterpart marked in the other. Between two sources each side marks the value the
 * conflict names that it holds, and nothing when it holds none.
 */
export function markBoth(mine: string, theirs: string, conflict: string | null, relation: Other["relation"]): [Run[], Run[]] {
  if (relation === "disagrees") return [valueRuns(mine, conflict), valueRuns(theirs, conflict)];
  // Always the older against the newer, so the tie-break gives the same marks from either version's page.
  const words = (text: string) => wordsOf(text).map((w) => w.trim());
  if (relation === "older") {
    // The other wording is the older one.
    const [older, newer] = align(words(theirs), words(mine));
    return [runsOf(mine, newer), runsOf(theirs, older)];
  }
  const [older, newer] = align(words(mine), words(theirs));
  return [runsOf(mine, older), runsOf(theirs, newer)];
}
