import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeAnswers } from "../../engine/answers.ts";
import { buildIndex } from "../../engine/indexer.ts";
import { lintTenant } from "../../engine/lint.ts";
import { MAX_OVERRIDE_CHARS } from "../../lib/kb/validate.ts";
import { makeFixture, question } from "./fixture.ts";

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

  it("takes a missing document, and skips a conflict, planted instructions and an unknown question by name", async () => {
    const source = "raw/acme/2026-06-01/policy.md";
    expect((await writeAnswers("acme", setup([save("2026-12-23", "Yes.")], question({ kind: "missing-source", source })))).written).toEqual([FILE]);
    for (const kind of ["conflict", "planted-instructions"]) {
      const { written, skipped } = await writeAnswers("acme", setup([save("2026-12-23", "Yes.")], question({ kind, source })));
      expect([written, skipped.length, skipped[0]]).toEqual([[], 1, expect.stringContaining(`q: only a gap or a missing document`)]);
    }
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

  it("fails one saved for another company", async () => {
    const root = setup([], gap, { "review/other/decisions.jsonl": `${save("2026-12-23", "One.")}\n`, [FILE]: "# Which one is right?\n\nA person answered this in Review on 2026-12-23.\n\n## Answer\n\nOne.\n" });
    expect(await lintErrors(root)).toEqual(fails);
  });
});
