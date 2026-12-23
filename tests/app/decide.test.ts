/** What a person can decide about an open question (docs/specs/s6a-decide.md). */
import { describe, expect, it } from "vitest";
import { choicesOf, decidedOf, draftOf, problemsOf, saidOf } from "../../components/review/decide.ts";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import { MAX_OVERRIDE_CHARS } from "../../lib/kb/validate.ts";

const [conflict, gap] = ["refund-timing", "gift-cards"].map((id) => fixtures("halden-goods").questions.find((q) => q.id === id)!);
const TERMS = conflict!.sources[0]!.path;

describe("settling a question", () => {
  it("offers each document only when sources disagree", () => {
    expect(choicesOf(conflict!).map((c) => c.label)).toEqual(["Terms of Service is right", "Shipping and Delivery (web page) is right", "I'll write the answer", "Close it without an answer"]);
    expect(choicesOf(gap!).map((c) => c.value)).toEqual(["answer", "close"]);
  });

  it("asks for what is missing, and only that", () => {
    expect(problemsOf({ pick: "", answer: "", why: "" })).toEqual({ pick: "Pick what settles it." });
    expect(problemsOf({ pick: "answer", answer: "  ", why: "" })).toEqual({ answer: "Write the answer." });
    expect(problemsOf({ pick: "close", answer: "", why: " " })).toEqual({ why: "Say why it can be closed." });
    expect(problemsOf({ pick: TERMS, answer: "", why: "" })).toEqual({});
    expect(problemsOf({ pick: "answer", answer: "a".repeat(MAX_OVERRIDE_CHARS), why: "" })).toEqual({});
    expect(problemsOf({ pick: "answer", answer: "a".repeat(MAX_OVERRIDE_CHARS + 1), why: "" })).toEqual({ answer: "Use 5,000 characters or fewer." });
  });

  it("keeps what was picked and leaves out an answer that wasn't", () => {
    const decided = decidedOf({ pick: TERMS, answer: "typed, then not picked", why: " It is the contract. " });
    expect(decided).toEqual({ outcome: "source", source: TERMS, why: "It is the contract." });
    expect(saidOf(decided, conflict!)).toBe("Terms of Service is right");
    expect(draftOf(decided)).toEqual({ pick: TERMS, answer: "", why: "It is the contract." });
  });
});
