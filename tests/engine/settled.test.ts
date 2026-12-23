import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { writeAnswers } from "../../engine/answers.ts";
import { openConflicts } from "../../engine/conflicts.ts";
import { buildIndex } from "../../engine/indexer.ts";
import { lintTenant } from "../../engine/lint.ts";
import type { AnswerDraft, ModelProvider, ModelRequest } from "../../engine/models/types.ts";
import { clearDedupe, prepare, respond } from "../../engine/respond.ts";
import { loadWiki } from "../../engine/wiki.ts";
import { clauseTitles, clauseView } from "../../lib/kb/clause.ts";
import type { IndexPage } from "../../lib/kb/types.ts";
import { makeFixture, page, question } from "./fixture.ts";

const DOC = "acme/clauses/return-window@v2"; // 14 days
const FAQ = "acme/clauses/return-window-faq@v1"; // 20 days
const ANSWER = "acme/clauses/return-window-answer@v1";
const CONFLICT = "acme/conflicts/window";
const FILE = "raw/acme/2026-12-23/answer-q.md";
const WORDS = "The return window is 14 days, whatever the FAQ says.";
const BEFORE = "2026-12-22";
const DAY = "2026-12-23";

const save = (answer: string | null, more: Record<string, unknown> = {}) =>
  `${JSON.stringify({ at: `${DAY}T10:00:00.000Z`, reviewer: "person@example.com", question: "q", outcome: "answer", source: null, answer, note: null, ...more })}\n`;
const clausePage = (id: string, title: string, source: string, quote: string, more: Record<string, unknown> = {}) =>
  page({ id, type: "clause", title, sources: [source], policy: "acme/policies/returns", version: 1, effective_from: "2026-06-01", effective_to: null, supersedes: null, ...more }, `> ${quote}\n\nHow long you have.`);
const conflict = (more: Record<string, unknown> = {}) =>
  page({ id: CONFLICT, type: "conflict", title: "Window: 14 days vs 20 days", sources: [], between: [DOC, FAQ], kind: "contradiction", resolution: "open", settled_by: [ANSWER], ...more }, `[[${DOC}]] and [[${FAQ}]] disagree. [[acme/sources/faq]] [[acme/sources/answer]]`);

const FILES: Record<string, string> = {
  "raw/acme/2026-06-01/faq.md": "# FAQ\n\nReturns are accepted within 20 days of delivery.\n",
  [FILE]: `# Which one is right?\n\nA person answered this in Review on ${DAY}.\n\n## Answer\n\n${WORDS}\n`,
  "review/acme/decisions.jsonl": save(WORDS),
  "wiki/acme/open-questions.md": question({ about: `[[${CONFLICT}]]` }),
  "wiki/acme/conflicts/window.md": conflict(),
  "wiki/acme/sources/faq.md": page({ id: "acme/sources/faq", type: "source", title: "FAQ", sources: ["raw/acme/2026-06-01/faq.md"], raw_path: "raw/acme/2026-06-01/faq.md", format: "md", drop_date: "2026-06-01", flags: [] }, "FAQ."),
  "wiki/acme/sources/answer.md": page({ id: "acme/sources/answer", type: "source", title: "Answer", sources: [FILE], raw_path: FILE, format: "md", drop_date: DAY, flags: [] }, "Answer."),
  "wiki/acme/clauses/return-window-faq@v1.md": clausePage(FAQ, "Return window (FAQ)", "raw/acme/2026-06-01/faq.md", "Returns are accepted within 20 days of delivery."),
  "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY }),
};
const setup = (more: Record<string, string | null> = {}) => makeFixture({ ...FILES, ...more });
const lint = async (root: string) => {
  await buildIndex("acme", root);
  return (await lintTenant("acme", root)).filter((f) => f.level === "error").map((f) => [f.rule, f.page]);
};

const citing = (pick: (req: ModelRequest) => { id: string; quote: string }[]): ModelProvider => {
  const reply = (req: ModelRequest) => ({
    draft: { answer: "14 days.", citations: pick(req).map((c) => ({ clause_id: c.id, quote: c.quote })), confidence: "high", escalate: false, escalate_reason: null } as AnswerDraft,
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    batch: false,
  });
  return { name: "mock", complete: async (req) => reply(req), completeMany: async (reqs) => reqs.map(reply) };
};
const all = citing((req) => req.context);
const given = async (asOf: string, root = setup(), asked = "returns accepted within how many days of delivery") => (await prepare("acme", asked, asOf, root)).context.map((c) => c.id);

beforeEach(() => clearDedupe());

describe("a person's answer to documents that disagree", () => {
  it("is written to raw/, unless both documents may be right", async () => {
    const bare = { [FILE]: null, "wiki/acme/sources/answer.md": null, "wiki/acme/clauses/return-window-answer@v1.md": null };
    const root = setup({ ...bare, "wiki/acme/conflicts/window.md": conflict({ settled_by: [] }) });
    expect(await writeAnswers("acme", root)).toEqual({ written: [FILE], skipped: [] });
    expect(readFileSync(path.join(root, FILE), "utf8")).toBe(FILES[FILE]);
    const both = setup({ ...bare, "wiki/acme/conflicts/window.md": conflict({ settled_by: [], kind: "two-views" }) });
    expect(await writeAnswers("acme", both)).toEqual({ written: [], skipped: [expect.stringContaining("both documents may be right")] });
    expect(existsSync(path.join(both, FILE))).toBe(false);
  });

  it("stands in for both documents from the day it was given, though the search only finds the documents", async () => {
    expect(await given(DAY)).toEqual([ANSWER]);
    expect(await given("2027-05-01")).toEqual([ANSWER]);
    expect((await given(BEFORE)).sort()).toEqual([DOC, FAQ].sort());
  });

  it("is quoted alone, and the answer still lists the disagreement and who settled it", async () => {
    const root = setup();
    const after = await respond("acme", "returns window", DAY, { root, provider: all });
    expect(after.citations.map((c) => c.quote)).toEqual([WORDS]);
    expect(after.conflicts).toEqual([{ id: CONFLICT, title: "Window: 14 days vs 20 days", kind: "contradiction", between: [DOC, FAQ], settled_by: ANSWER }]);
    const before = await respond("acme", "returns window", BEFORE, { root, provider: all });
    expect(before.citations).toHaveLength(2);
    expect(before.conflicts).toEqual([{ id: CONFLICT, title: "Window: 14 days vs 20 days", kind: "contradiction", between: [DOC, FAQ] }]);
  });

  it("reaches the model with the question the person was answering, which can't be quoted", async () => {
    const root = setup();
    const { context, request } = await prepare("acme", "returns window", DAY, root);
    expect(context.map((c) => c.answers_question)).toEqual(["Which one is right?"]);
    expect(request.prompt).toContain(`answers_question="Which one is right?">\n${WORDS}\n</clause>`);
    const quoting = await respond("acme", "returns window", DAY, { root, provider: citing(() => [{ id: ANSWER, quote: "Which one is right?" }]) });
    expect(quoting.escalate).toBe(true);
    const documents = await prepare("acme", "returns window", BEFORE, root);
    expect(documents.context.every((c) => !("answers_question" in c))).toBe(true);
    expect(documents.request.prompt).not.toContain("answers_question");
  });

  it("stops standing in once it has ended", async () => {
    const ended = setup({ "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY, effective_to: "2026-12-31" }) });
    expect(await given("2026-12-31", ended)).toEqual([ANSWER]);
    expect((await given("2027-01-01", ended)).sort()).toEqual([DOC, FAQ].sort());
  });

  it("doesn't hide a newer document that disagrees with it", async () => {
    const NEW = "acme/clauses/return-window-notice@v1";
    const root = setup({
      "wiki/acme/clauses/return-window-notice@v1.md": clausePage(NEW, "Return window (notice)", "raw/acme/2027-01-10/notice.md", "Returns are accepted within 7 days of delivery.", { effective_from: "2027-01-10" }),
      "wiki/acme/conflicts/notice.md": page({ id: "acme/conflicts/notice", type: "conflict", title: "Notice", sources: [], between: [ANSWER, NEW], kind: "contradiction", resolution: "open" }, "They disagree."),
    });
    expect((await given("2027-01-10", root)).sort()).toEqual([ANSWER, NEW].sort());
    const one = await respond("acme", "returns window", "2027-01-10", { root, provider: citing((req) => req.context.slice(0, 1)) });
    expect(one.escalate, "one side alone never passes").toBe(true);
  });

  it("keeps a document that is also in a conflict nobody settled, and never says a person settled what isn't quoted", async () => {
    const root = setup({
      "wiki/acme/conflicts/other.md": page({ id: "acme/conflicts/other", type: "conflict", title: "Other", sources: [], between: [DOC, "acme/clauses/fee@v1"], kind: "contradiction", resolution: "open" }, "They disagree."),
      "wiki/acme/clauses/fee@v1.md": clausePage("acme/clauses/fee@v1", "Fee", "raw/acme/2026-06-01/faq.md", "Late returns cost a fee."),
    });
    expect((await given(DAY, root)).sort()).toEqual([ANSWER, DOC, "acme/clauses/fee@v1"].sort());
    const documents = await respond("acme", "returns window", DAY, { root, provider: citing((req) => req.context.filter((c) => c.id !== ANSWER)) });
    expect(documents.conflicts.map((c) => [c.id, c.settled_by])).toEqual([["acme/conflicts/other", undefined], [CONFLICT, undefined]]);
  });
});

describe("lint on a settled conflict", () => {
  it("passes one backed by a saved answer, and still warns that the documents disagree", async () => {
    const root = setup();
    expect(await lint(root)).toEqual([]);
    expect((await lintTenant("acme", root)).find((f) => f.rule === "open-conflict")?.message).toContain("still disagree");
  });

  it("fails one with no saved answer of a person behind it", async () => {
    expect(await lint(setup({ "wiki/acme/conflicts/window.md": conflict({ settled_by: [DOC] }) })), "a document").toContainEqual(["settled-by", CONFLICT]);
    expect(await lint(setup({ "wiki/acme/conflicts/window.md": conflict({ settled_by: ANSWER }) })), "not a list").toContainEqual(["settled-by", CONFLICT]);
    expect(await lint(setup({ "wiki/acme/conflicts/window.md": conflict({ settled_by: ["acme/clauses/none@v1"] }) })), "no such clause").toContainEqual(["broken-link", CONFLICT]);
    expect(await lint(setup({ "review/acme/decisions.jsonl": "" })), "never saved").toEqual(expect.arrayContaining([["answer-not-saved", FILE], ["settled-by", CONFLICT]]));
    const elsewhere = question({ about: `[[${CONFLICT}]]`, id: "window" }) + question({ kind: "gap", source: "none" }).split("Intro.\n\n")[1]!;
    expect(await lint(setup({ "wiki/acme/open-questions.md": elsewhere })), "an answer to another question").toContainEqual(["settled-by", CONFLICT]);
  });

  it("fails an answer that no conflict page points to", async () => {
    expect(await lint(setup({ "wiki/acme/conflicts/window.md": conflict({ settled_by: [] }) }))).toContainEqual(["settled-by", ANSWER]);
  });

  it("fails an answer that still holds in the wiki after the person decided something else, until it has an end", async () => {
    const root = setup();
    writeFileSync(path.join(root, "review/acme/decisions.jsonl"), save(null, { at: "2027-01-01T10:00:00.000Z", outcome: "close", note: "Asked legal instead" }), { flag: "a" });
    expect(await lint(root)).toEqual([["answer-replaced", ANSWER]]);
    const end = (effective_to: string) => writeFileSync(path.join(root, "wiki/acme/clauses/return-window-answer@v1.md"), clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY, effective_to }));
    end("2027-01-01");
    expect(await lint(root), "a day too late").toEqual([["answer-replaced", ANSWER]]);
    end("2026-12-31");
    expect(await lint(root)).toEqual([]);
  });

  it("lets a withdrawn answer end, and the same answer start again days later as a new version", async () => {
    const AGAIN = "acme/clauses/return-window-answer@v2";
    const LATER = "raw/acme/2027-01-10/answer-q.md";
    const root = setup({
      "review/acme/decisions.jsonl": save(WORDS) + save(null, { at: "2027-01-01T10:00:00.000Z", outcome: "close", note: "Asked legal" }) + save(WORDS, { at: "2027-01-10T10:00:00.000Z" }),
      [LATER]: FILES[FILE]!.replace(DAY, "2027-01-10"),
      "wiki/acme/conflicts/window.md": conflict({ settled_by: [ANSWER, AGAIN] }),
      "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY, effective_to: "2026-12-31", status: "superseded" }),
      "wiki/acme/clauses/return-window-answer@v2.md": clausePage(AGAIN, "Which window holds", LATER, WORDS, { version: 2, effective_from: "2027-01-10", supersedes: ANSWER }),
    });
    expect((await lint(root)).filter(([rule]) => rule !== "orphan")).toEqual([]);
    expect(await given("2026-12-31", root)).toEqual([ANSWER]);
    expect((await given("2027-01-05", root)).sort(), "nobody's answer holds in between").toEqual([DOC, FAQ].sort());
    expect(await given("2027-01-10", root)).toEqual([AGAIN]);
  });
});

describe("lint on the days of two answers", () => {
  const V2 = "acme/clauses/return-window-answer@v2";
  const OTHER = "It is 20 days now.";
  const file = (day: string, words: string) => `# Which one is right?\n\nA person answered this in Review on ${day}.\n\n## Answer\n\n${words}\n`;
  const on = (day: string, answer: string | null) => save(answer, { at: `${day}T10:00:00.000Z`, ...(answer ? {} : { outcome: "close", note: "Asked legal" }) });
  /** The first answer from December 23 to `to`, then a second version from `from` that quotes `words`, answered on `day`. */
  const found = async (decisions: string[], to: string | null, day: string, from: string, words: string) => {
    const root = setup({
      "review/acme/decisions.jsonl": decisions.join(""),
      [`raw/acme/${day}/answer-q.md`]: file(day, words),
      "wiki/acme/conflicts/window.md": conflict({ settled_by: [ANSWER, V2] }),
      "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY, effective_to: to, status: "superseded" }),
      "wiki/acme/clauses/return-window-answer@v2.md": clausePage(V2, "Which window holds", `raw/acme/${day}/answer-q.md`, words, { version: 2, effective_from: from, supersedes: ANSWER }),
    });
    await buildIndex("acme", root);
    return (await lintTenant("acme", root)).filter((f) => ["overlapping-dates", "answer-replaced", "answer-runs-on", "answer-ends-early", "answer-starts-early"].includes(f.rule)).map((f) => [f.level, f.rule]);
  };

  it("one that names its own end may end early, with nothing in force until the next", async () => {
    expect(await found([on(DAY, WORDS), on("2027-03-01", OTHER)], "2026-12-31", "2027-03-01", "2027-03-01", OTHER)).toEqual([["warning", "answer-ends-early"]]);
  });
  it("one replaced by an answer nobody compiled still ends when it was replaced", async () => {
    const history = [on(DAY, WORDS), on("2027-01-02", OTHER), on("2027-01-05", null), on("2027-01-10", WORDS)];
    expect(await found(history, "2027-01-01", "2027-01-10", "2027-01-10", WORDS)).toEqual([]);
    expect(await found(history, "2027-01-04", "2027-01-10", "2027-01-10", WORDS)).toEqual([["error", "answer-replaced"]]);
    expect(await found(history, "2027-01-09", "2027-01-10", "2027-01-10", WORDS), "quoted for days when another answer held").toEqual([["error", "answer-replaced"]]);
  });
  it("one that runs on until a later start is a warning", async () => {
    expect(await found([on(DAY, WORDS), on("2027-01-02", OTHER)], "2027-01-19", "2027-01-02", "2027-01-20", OTHER)).toEqual([["warning", "answer-runs-on"]]);
    expect(await found([on(DAY, WORDS), on("2027-01-02", OTHER)], "2027-01-01", "2027-01-02", "2027-01-02", OTHER)).toEqual([]);
  });
  it("one reworded before anyone compiled it can still start later", async () => {
    const history = [on(DAY, WORDS), on("2027-01-02", "From January 20 it is 20 days."), on("2027-01-03", OTHER)];
    expect(await found(history, "2027-01-19", "2027-01-03", "2027-01-20", OTHER)).toEqual([["warning", "answer-runs-on"]]);
  });
  it("one waiting for a later start still ends the day before the question is closed", async () => {
    const history = [on(DAY, WORDS), on("2027-01-02", OTHER), on("2027-01-10", null)];
    const second: [string, string] = ["error", "answer-replaced"]; // the second version has no end here, so it is always wrong
    expect(await found(history, "2027-01-19", "2027-01-02", "2027-01-20", OTHER)).toEqual([["error", "answer-replaced"], second]);
    expect(await found(history, "2027-01-09", "2027-01-02", "2027-01-20", OTHER)).toEqual([["warning", "answer-runs-on"], second]);
  });
  it("a clause that starts before its answer was saved is a warning", async () => {
    const history = [on(DAY, WORDS), on("2026-12-28", null), on("2027-01-05", WORDS)];
    expect(await found(history, "2026-12-27", "2027-01-05", "2026-12-28", WORDS)).toEqual([["warning", "answer-starts-early"]]);
  });
  it("versions that aren't neighbors never hold on the same day", async () => {
    const V3 = "acme/clauses/return-window-answer@v3";
    const third = (to: string) => setup({
      "review/acme/decisions.jsonl": on(DAY, WORDS) + on("2027-01-02", OTHER) + on("2027-01-10", "Now 5."),
      "raw/acme/2027-01-02/answer-q.md": file("2027-01-02", OTHER),
      "raw/acme/2027-01-10/answer-q.md": file("2027-01-10", "Now 5."),
      "wiki/acme/conflicts/window.md": conflict({ settled_by: [ANSWER, V2, V3] }),
      "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "W", FILE, WORDS, { effective_from: DAY, effective_to: to, status: "superseded" }),
      "wiki/acme/clauses/return-window-answer@v2.md": clausePage(V2, "W", "raw/acme/2027-01-02/answer-q.md", OTHER, { version: 2, effective_from: "2027-02-01", effective_to: "2027-01-09", supersedes: ANSWER, status: "superseded" }),
      "wiki/acme/clauses/return-window-answer@v3.md": clausePage(V3, "W", "raw/acme/2027-01-10/answer-q.md", "Now 5.", { version: 3, effective_from: "2027-01-10", supersedes: V2 }),
    });
    const dates = async (to: string) => (await lint(third(to))).filter(([rule]) => rule !== "orphan");
    expect(await dates("2027-01-31")).toEqual([["overlapping-dates", ANSWER]]);
    expect(await dates("2027-01-09"), "the first one applies until the third").toEqual([]);
  });
  it("two never hold on the same day", async () => {
    const history = [on(DAY, WORDS), on("2026-12-28", null), on("2027-01-05", WORDS)];
    expect(await found(history, "2026-12-27", "2027-01-05", "2026-12-25", WORDS)).toContainEqual(["error", "overlapping-dates"]);
    expect(await found(history, "2026-12-27", "2027-01-05", "2027-01-05", WORDS)).toEqual([]);
  });
  it("a date that can't be read is reported, not a crash", async () => {
    expect((await lint(setup({ "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "W", FILE, WORDS, { effective_from: "soon", effective_to: "2026-13-45" }) }))).map(([rule]) => rule)).toContain("bad-date");
  });
  it("one clause can't quote two answers", async () => {
    const again = "raw/acme/2027-01-05/answer-q.md";
    const root = setup({
      "review/acme/decisions.jsonl": on(DAY, WORDS) + on("2026-12-28", null) + on("2027-01-05", WORDS),
      [again]: file("2027-01-05", WORDS),
      "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY, sources: [FILE, again] }),
    });
    expect(await lint(root)).toContainEqual(["bad-sources", ANSWER]);
  });
  it("an answer never settles a conflict where both sides can be right", async () => {
    expect(await lint(setup({ "wiki/acme/conflicts/window.md": conflict({ kind: "two-views" }) }))).toEqual([["settled-by", CONFLICT]]);
    // One read as such only after the answer ended keeps its history.
    const ended = { "review/acme/decisions.jsonl": on(DAY, WORDS) + on("2026-12-28", null), "wiki/acme/clauses/return-window-answer@v1.md": clausePage(ANSWER, "Which window holds", FILE, WORDS, { effective_from: DAY, effective_to: "2026-12-27" }) };
    expect(await lint(setup({ ...ended, "wiki/acme/conflicts/window.md": conflict({ kind: "two-views" }) }))).toEqual([]);
  });
});

describe("what the app is told", () => {
  it("names the answer on each document's clause and on the answer itself, from its day on", async () => {
    const { pages } = await loadWiki("acme", setup());
    const index = pages.map((p) => ({ ...p.data, id: p.id, links: p.links, body: p.body, quote: p.quote ?? undefined, summary: p.summary }) as unknown as IndexPage);
    const view = (id: string, day: string) => clauseView(index, openConflicts(pages, DAY), id, day)!;
    for (const id of [DOC, FAQ, ANSWER]) expect(view(id, DAY), id).toMatchObject({ conflict: "Window: 14 days vs 20 days", settled_by: ANSWER });
    expect(view(DOC, DAY).other).toMatchObject({ id: FAQ, relation: "disagrees" });
    expect(view(DOC, BEFORE).settled_by).toBeNull();
    const answer = await respond("acme", "returns window", DAY, { root: setup(), provider: all });
    expect(Object.keys(clauseTitles(index, answer)).sort()).toEqual([ANSWER, DOC, FAQ].sort());
  });
});
