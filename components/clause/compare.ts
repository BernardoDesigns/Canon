/**
 * The other wording on the clause page (docs/specs/s1b-2-clause-comparison.md): its label and which words of a
 * quote are marked. No React. A mark only wraps the quote's own characters, so joining the runs gives the quote back.
 */
import type { ClauseView } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";

export type Run = { text: string; marked: boolean };
type Other = NonNullable<ClauseView["other"]>;

/** "Earlier version, until March 1, 2026", "Newer version, from ..." or "Another source". */
export function wordingLabel(other: Other): string {
  if (other.relation === "disagrees") return "Another source";
  if (other.relation === "newer") return `Newer version, from ${longDate(other.effective_from)}`;
  return other.effective_to ? `Earlier version, until ${longDate(other.effective_to)}` : "Earlier version";
}

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");

/** Which words of `a` are not in `b` at the same place in the sentence (longest common run of words). */
function changed(a: string[], b: string[]): boolean[] {
  const rest = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      rest[i]![j] = bare(a[i]!) === bare(b[j]!) ? rest[i + 1]![j + 1]! + 1 : Math.max(rest[i + 1]![j]!, rest[i]![j + 1]!);
  const out = a.map(() => true);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (bare(a[i]!) === bare(b[j]!)) {
      out[i] = false;
      i++;
      j++;
    } else if (rest[i + 1]![j]! >= rest[i]![j + 1]!) i++;
    else j++;
  }
  return out;
}

/**
 * `text` in runs, the differing ones marked. Between two versions that is word by word against `other`. Between two
 * sources it is the one value the conflict's title names ("Refund timing: 10 business days vs 5 days") that this
 * quote holds, and nothing when none is found.
 */
export function markRuns(text: string, other: string, conflict: string | null, relation: Other["relation"]): Run[] {
  if (relation === "disagrees") {
    const value = conflict?.split(":").slice(1).join(":").split(" vs ").map((v) => v.trim()).find((v) => v && text.includes(v));
    if (!value) return [{ text, marked: false }];
    const at = text.indexOf(value);
    return [
      { text: text.slice(0, at), marked: false },
      { text: value, marked: true },
      { text: text.slice(at + value.length), marked: false },
    ].filter((run) => run.text);
  }
  // Split keeping each space with the word before it, so the runs join back to exactly the quote.
  const words = text.match(/\S+\s*/g) ?? [];
  const flags = changed(words.map((w) => w.trim()), other.split(/\s+/).filter(Boolean));
  const runs: Run[] = [];
  words.forEach((word, i) => {
    const last = runs.at(-1);
    if (last && last.marked === flags[i]) last.text += word;
    else runs.push({ text: word, marked: flags[i]! });
  });
  // The space after a marked word stays outside its mark, so the underline stops at the word.
  return runs.flatMap((run) => {
    const kept = run.text.trimEnd();
    return run.marked && kept.length < run.text.length ? [{ text: kept, marked: true }, { text: run.text.slice(kept.length), marked: false }] : [run];
  });
}
