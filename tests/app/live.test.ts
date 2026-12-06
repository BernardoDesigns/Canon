/**
 * The live Ask page's plain logic (docs/specs/s4b-2a-live-asking.md): the count, the
 * name of an arriving answer and the note under a recorded one. What it looks like and
 * does in a browser is checked by tests/storybook/live-page.spec.ts.
 */
import { describe, expect, it } from "vitest";
import { recordedNote } from "../../components/ask/demo.ts";
import { answerName, countOf, countText, dayOf, MAX_QUESTION, overText } from "../../components/ask/live.ts";
import { MAX_QUESTION_CHARS, parseAskInput } from "../../lib/kb/validate.ts";

/** Emoji and accents, composed and decomposed, joined family emoji among them, with line breaks. */
const PASTED = "Can my team\u{1F468}‍\u{1F469}‍\u{1F467} return café and café stock?\nThanks \u{1F600}\u{1F600}\n";

/** `PASTED` repeated, then cut to exactly this many UTF-16 code units, whole emoji only, padded with letters. */
function pastedOf(length: number): string {
  let text = "";
  while (text.length + PASTED.length <= length) text += PASTED;
  return text + "x".repeat(length - text.length);
}

describe("the count", () => {
  it("is the server's cap", () => {
    expect(MAX_QUESTION).toBe(MAX_QUESTION_CHARS);
  });

  it("agrees with parseAskInput at 1,000 and 1,001, for an emoji-heavy question", () => {
    expect(pastedOf(1000)).toContain("\u{1F600}");
    for (const length of [1000, 1001]) {
      const question = pastedOf(length);
      expect(countOf(question)).toBe(length);
      expect(countOf(question) <= MAX_QUESTION, `${length}`).toBe(parseAskInput({ question }).ok);
    }
  });

  it("counts the raw value, before trimming and without normalizing", () => {
    expect(countOf("  hi  ")).toBe(6);
    expect(countOf("é")).toBe(1);
    expect(countOf("é")).toBe(2);
    expect(countOf("\u{1F600}")).toBe(2);
    expect(countOf("\u{1F468}‍\u{1F469}‍\u{1F467}")).toBe(8);
  });

  it("says how many characters to cut, one and many", () => {
    expect(countText(950)).toBe("950 of 1,000 characters");
    expect(overText(1001)).toBe("1,001 of 1,000 characters. Remove 1 character to ask.");
    expect(overText(1012)).toBe("1,012 of 1,000 characters. Remove 12 characters to ask.");
  });
});

describe("the name of an arriving answer", () => {
  it("is the question, when it fits in 80", () => {
    expect(answerName("How many days do I have to return something?")).toBe("Answer to: How many days do I have to return something?");
    expect(answerName(`${"a".repeat(80)}`)).toBe(`Answer to: ${"a".repeat(80)}`);
  });

  it("is cut at the last word break before 80, and ends in an ellipsis", () => {
    const question = "What does the Remote Work Policy say about working from a different time zone than my team?";
    expect(answerName(question)).toBe("Answer to: What does the Remote Work Policy say about working from a different time zone…");
  });

  it("is cut at 80 when there is no word break before it, and keeps no half an emoji", () => {
    expect(answerName("a".repeat(120))).toBe(`Answer to: ${"a".repeat(80)}…`);
    expect(answerName(`${"a".repeat(79)}\u{1F600}${"a".repeat(10)}`)).toBe(`Answer to: ${"a".repeat(79)}…`);
  });

  it("keeps a whole word that ends exactly at 80, and reads line breaks as spaces", () => {
    expect(answerName(`${"a".repeat(80)} more`)).toBe(`Answer to: ${"a".repeat(80)}…`);
    expect(answerName("one\ntwo\n\nthree")).toBe("Answer to: one two three");
  });
});

describe("the day a picked date is sent as", () => {
  it("is the picked day itself, whatever the machine's time zone", () => {
    expect(dayOf(new Date(2026, 0, 10))).toBe("2026-01-10");
    expect(dayOf(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
  });
});

describe("the note under a recorded answer", () => {
  it("names the day it was recorded when that isn't the day it answers for", () => {
    expect(recordedNote("2026-11-22T12:00:00Z", "2026-01-10", "2026-12-05")).toBe("This answer was recorded on November 22, 2026.");
  });

  it("says that day, when it was recorded on the day it answers for", () => {
    expect(recordedNote("2026-11-22T12:00:00Z", "2026-11-22", "2026-12-05")).toBe("This answer was recorded that day.");
  });

  it("says today, on that day", () => {
    expect(recordedNote("2026-11-22T12:00:00Z", "2026-11-22", "2026-11-22")).toBe("This answer was recorded today.");
  });
});
