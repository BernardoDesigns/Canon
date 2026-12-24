import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeAnswers } from "../../engine/answers.ts";
import { buildIndex } from "../../engine/indexer.ts";
import { lintTenant } from "../../engine/lint.ts";
import { MAX_OVERRIDE_CHARS } from "../../lib/kb/validate.ts";
import { makeFixture, page, question } from "./fixture.ts";

const EMAIL = "person@example.com";
const save = (day: string, answer: string | null, more: Record<string, unknown> = {}) =>
  JSON.stringify({ at: `${day}T10:00:00.000Z`, reviewer: EMAIL, question: "q", outcome: "answer", source: null, answer, note: null, ...more });
const gap = question({ kind: "gap", source: "none" });
const setup = (decisions: string[], questions = gap, more: Record<string, string> = {}) =>
  makeFixture({ "wiki/acme/open-questions.md": questions, "review/acme/decisions.jsonl": decisions.map((d) => `${d}\n`).join(""), ...more });
const add = (root: string, line: string) => writeFileSync(path.join(root, "review/acme/decisions.jsonl"), `${line}\n`, { flag: "a" });
const text = (root: string, file: string) => readFileSync(path.join(root, file), "utf8");
const lintErrors = async (root: string) => {
  await buildIndex("acme", root);
  return (await lintTenant("acme", root)).filter((f) => f.level === "error").map((f) => [f.rule, f.page]);
};
const FILE = "raw/acme/2026-12-23/answer-q.md";

describe("writing answers to raw/", () => {
  it("writes the question, the day and the words, and never the email", async () => {
    const root = setup([save("2026-12-23", "Gift cards never expire.")]);
    expect(await writeAnswers("acme", root)).toEqual({ written: [FILE], skipped: [] });
    expect(text(root, FILE)).toBe("# Which one is right?\n\nA person answered this in Review on 2026-12-23.\n\n## Answer\n\nGift cards never expire.\n");
    expect(text(root, FILE)).not.toContain(EMAIL);
    expect(await lintErrors(root)).toEqual([]);
  });

  it("does nothing with no decisions, or none on a question", async () => {
    expect(await writeAnswers("acme", makeFixture())).toEqual({ written: [], skipped: [] });
    const onPage = JSON.stringify({ at: "2026-12-23T10:00:00.000Z", reviewer: EMAIL, target: "acme/policies/returns", decision: "approve", note: null, override: null });
    expect(await writeAnswers("acme", setup([onPage]))).toEqual({ written: [], skipped: [] });
  });

  it("keeps earlier files untouched when an answer changes, and writes nothing twice", async () => {
    const root = setup([save("2026-12-23", "One.")]);
    await writeAnswers("acme", root);
    const first = text(root, FILE);
    expect((await writeAnswers("acme", root)).written).toEqual([]);
    add(root, save("2026-12-23", "One.", { note: "same words" }));
    expect((await writeAnswers("acme", root)).written).toEqual([]);
    add(root, save("2026-12-23", "Two."));
    expect((await writeAnswers("acme", root)).written).toEqual(["raw/acme/2026-12-23/answer-q.2.md"]);
    add(root, save("2026-12-24", "Three."));
    expect((await writeAnswers("acme", root)).written).toEqual(["raw/acme/2026-12-24/answer-q.md"]);
    expect(text(root, FILE), "earlier files untouched").toBe(first);
    expect(await lintErrors(root)).toEqual([]);
  });

  it("counts only the last decision on a question", async () => {
    const root = setup([save("2026-12-23", "One."), save("2026-12-23", null, { outcome: "close", note: "Not needed" })]);
    expect(await writeAnswers("acme", root)).toEqual({ written: [], skipped: [] });
    expect(existsSync(path.join(root, FILE))).toBe(false);
  });

  it("writes the same words again when they were withdrawn in between", async () => {
    const closed = (day: string) => save(day, null, { outcome: "close", note: "Not needed" });
    const root = setup([save("2026-12-23", "One.")]);
    await writeAnswers("acme", root);
    add(root, closed("2026-12-23"));
    add(root, save("2026-12-23", "One."));
    expect((await writeAnswers("acme", root)).written, "the same day").toEqual(["raw/acme/2026-12-23/answer-q.2.md"]);
    add(root, closed("2026-12-24"));
    add(root, save("2026-12-25", "One."));
    expect((await writeAnswers("acme", root)).written, "a later day").toEqual(["raw/acme/2026-12-25/answer-q.md"]);
    expect(await lintErrors(root)).toEqual([]);
  });

  it("takes a missing document and sources that disagree, and skips planted instructions and an unknown question by name", async () => {
    const source = "raw/acme/2026-06-01/policy.md";
    for (const kind of ["missing-source", "conflict"]) {
      expect((await writeAnswers("acme", setup([save("2026-12-23", "Yes.")], question({ kind, source })))).written, kind).toEqual([FILE]);
    }
    expect(await writeAnswers("acme", setup([save("2026-12-23", "Yes.")], question({ kind: "planted-instructions", source })))).toEqual({ written: [], skipped: [expect.stringContaining("q: instructions planted for an AI")] });
    for (const id of ["other", "../../other/x"]) {
      const { written, skipped } = await writeAnswers("acme", setup([save("2026-12-23", "Yes.", { question: id })]));
      expect([written, skipped]).toEqual([[], [`${id}: no such question in open-questions.md`]]);
    }
  });

  it("keeps awkward and very long words as they are", async () => {
    for (const answer of ["First.\n\n## Answer\n\n> \"Quoted\"\n\n- a list", "x".repeat(MAX_OVERRIDE_CHARS)]) {
      const root = setup([save("2026-12-23", answer)]);
      await writeAnswers("acme", root);
      expect(text(root, FILE).endsWith(`## Answer\n\n${answer}\n`)).toBe(true);
      expect(await lintErrors(root)).toEqual([]);
    }
  });
});

describe("lint on answer files", () => {
  const fails = [["answer-not-saved", FILE]];

  it("an invented answer fails lint", async () => {
    expect(await lintErrors(setup([], gap, { [FILE]: "# Which one is right?\n\nMade up.\n" }))).toEqual(fails);
  });

  it("fails one whose question, day or words were changed", async () => {
    for (const [from, to] of [["Which one", "Which two"], ["2026-12-23", "2026-12-22"], ["One.", "One!"]] as const) {
      const root = setup([save("2026-12-23", "One.")]);
      await writeAnswers("acme", root);
      writeFileSync(path.join(root, FILE), text(root, FILE).replace(from, to));
      expect(await lintErrors(root), from).toEqual(fails);
    }
  });

  // The one in other letters is in a folder of its own: on a Mac's disk it would replace the real answer beside it.
  it("fails one that isn't where answers go: loose, a folder deeper, or in other letters", async () => {
    for (const file of ["raw/acme/answer-q.md", "raw/acme/2026-12-23/more/answer-q.md", "raw/acme/extra/answer-q.md", "raw/acme/2026-12-24/Answer-q.md", "raw/acme/2026-12-23/answer-q.txt"]) {
      const root = setup([save("2026-12-23", "One.")]);
      await writeAnswers("acme", root);
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), text(root, FILE));
      expect(await lintErrors(root), file).toEqual([["answer-not-saved", file]]);
    }
  });

  it("warns about an answer that holds and isn't in raw/ yet", async () => {
    const root = setup([save("2026-12-23", "One.")]);
    const waiting = async () => (await lintTenant("acme", root)).filter((f) => f.rule === "answer-not-written").map((f) => [f.level, f.page]);
    expect(await waiting()).toEqual([["warning", FILE]]);
    await writeAnswers("acme", root);
    expect(await waiting()).toEqual([]);
  });

  it("fails one saved for another company", async () => {
    const root = setup([], gap, { "review/other/decisions.jsonl": `${save("2026-12-23", "One.")}\n`, [FILE]: "# Which one is right?\n\nA person answered this in Review on 2026-12-23.\n\n## Answer\n\nOne.\n" });
    expect(await lintErrors(root)).toEqual(fails);
  });
});

describe("lint on a clause that quotes an answer no document covers", () => {
  const CLAUSE = "acme/clauses/gift-cards@v1";
  const clauseOf = (quote: string, more: Record<string, unknown> = {}) =>
    page({ id: CLAUSE, type: "clause", title: "Gift cards", sources: [FILE], policy: "acme/policies/returns", version: 1, effective_from: "2026-12-23", effective_to: null, supersedes: null, ...more }, `> ${quote}\n\nWhether they expire.`);
  /** The gap, answered and compiled. `[[id]]` on the policy page keeps the clause and its source from being orphans. */
  const compiled = async (quote: string, decisions = [save("2026-12-23", "Gift cards never expire.")], more?: Record<string, unknown>) => {
    const root = setup(decisions, gap, {
      "wiki/acme/clauses/gift-cards@v1.md": clauseOf(quote, more),
      "wiki/acme/sources/answer.md": page({ id: "acme/sources/answer", type: "source", title: "Answer", sources: [FILE], raw_path: FILE, format: "md", drop_date: "2026-12-23", flags: [] }, `Feeds [[${CLAUSE}]].`),
      "wiki/acme/topics/cards.md": page({ id: "acme/topics/cards", type: "topic", title: "Cards", sources: [], related: [] }, "[[acme/sources/answer]] [[acme/policies/returns]]"),
      [FILE]: "# Which one is right?\n\nA person answered this in Review on 2026-12-23.\n\n## Answer\n\nGift cards never expire.\n",
    });
    return (await lintErrors(root)).filter(([, id]) => id !== "acme/topics/cards");
  };

  it("passes the person's own words, whole or in part", async () => {
    expect(await compiled("Gift cards never expire.")).toEqual([]);
    expect(await compiled("never expire")).toEqual([]);
  });

  it("fails the question's words, or Canon's own around the answer", async () => {
    for (const quote of ["Which one is right?", "A person answered this in Review on 2026-12-23.", "Answer Gift cards never expire."]) {
      expect(await compiled(quote), quote).toEqual([["quote-not-verbatim", CLAUSE]]);
    }
  });

  it("fails one the person has since withdrawn, until it ends the day before", async () => {
    const decisions = [save("2026-12-23", "Gift cards never expire."), save("2026-12-28", null, { outcome: "close", note: "Ask legal" })];
    for (const effective_to of [null, "2026-12-28", "2026-12-31"]) {
      expect(await compiled("Gift cards never expire.", decisions, { effective_to }), String(effective_to)).toEqual([["answer-replaced", CLAUSE]]);
    }
    // An earlier end is only a warning: the answer itself may name it.
    for (const effective_to of ["2026-12-27", "2026-12-26"]) expect(await compiled("Gift cards never expire.", decisions, { effective_to }), effective_to).toEqual([]);
  });

  const Z = "Gift cards never expire.";
  const compiledFrom = (sources: string[], quote: string, decisions: string[], more: Record<string, unknown> = {}) => compiled(quote, decisions, { sources, ...more });

  it("never asks a document's clause to end because an answer it also cites was withdrawn", async () => {
    const decisions = [save("2026-12-23", Z), save("2026-12-28", null, { outcome: "close", note: "Ask legal" })];
    expect(await compiledFrom(["raw/acme/2026-06-01/policy.md", FILE], "Returns are accepted within 14 days of delivery.", decisions)).toEqual([]);
  });

  it("fails a source path spelled another way, so nothing gets past the check on a person's words", async () => {
    for (const odd of ["raw/acme/2026-12-23/./answer-q.md", "raw/acme/2026-12-23/Answer-q.md", "raw/acme//2026-12-23/answer-q.md"]) {
      expect(await compiledFrom([odd], "Which one is right?", [save("2026-12-23", Z)]), odd).toEqual([["missing-source", CLAUSE], ["quote-not-verbatim", CLAUSE]]);
    }
  });

  it("passes words that look like Markdown, copied as they are", async () => {
    for (const words of ["30. June is the last day.", "Use code GIFT__2026.", "**Never** for cash."]) {
      const root = setup([save("2026-12-23", words)], gap, { "wiki/acme/clauses/gift-cards@v1.md": clauseOf(words) });
      await writeAnswers("acme", root);
      expect((await lintErrors(root)).map(([rule]) => rule), words).not.toContain("quote-not-verbatim");
    }
  });

  it("a folder named like an answer doesn't stop lint", async () => {
    const root = setup([save("2026-12-23", Z)], gap, { [`${FILE}/note.txt`]: "x" });
    expect(await lintErrors(root)).toEqual([]);
  });
});
