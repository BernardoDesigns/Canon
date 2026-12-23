import { describe, expect, it } from "vitest";
import { buildIndex } from "../../engine/indexer.ts";
import { lintTenant } from "../../engine/lint.ts";
import { FLAG_KIND, QUESTION_FIELDS, parseQuestions } from "../../engine/questions.ts";
import { loadTenants } from "../../engine/tenants.ts";
import { loadWiki } from "../../engine/wiki.ts";
import { makeFixture, page, question } from "./fixture.ts";

async function errors(overrides: Record<string, string>) {
  const root = makeFixture(overrides);
  await buildIndex("acme", root);
  return (await lintTenant("acme", root)).filter((f) => f.level === "error").map((f) => f.rule);
}
const file = (text: string) => ({ "wiki/acme/open-questions.md": text });

describe("the real open questions", () => {
  const read = async (tenant: string) => parseQuestions((await loadWiki(tenant)).rootFiles["open-questions.md"]!);

  it("are the four the documents leave open", async () => {
    const kinds = async (t: string) => (await read(t)).map((q) => [q.fields.id, q.fields.kind, q.sources.length]);
    expect(await kinds("halden-goods")).toEqual([["refund-timing", "conflict", 2], ["gift-cards", "gap", 0]]);
    expect(await kinds("brightwater-labs")).toEqual([["remote-work-policy", "missing-source", 1], ["product-faq-instruction", "planted-instructions", 1]]);
  });

  it("only ever files an item as open, and unassigned", async () => {
    for (const t of loadTenants()) {
      for (const q of await read(t.id)) {
        expect([q.fields.status, q.fields.owner], q.fields.id).toEqual(["open", "unassigned"]);
        expect(q.title, q.fields.id).toMatch(/\?$/);
        expect(q.note, q.fields.id).not.toBe("");
      }
    }
  });
});

describe("reading the file", () => {
  it("reads every field, the links and the note, and leaves out the intro", () => {
    expect(parseQuestions(question({ about: "[[acme/policies/returns]], [[acme/topics/x]]" }))).toEqual([{
      title: "Which one is right?",
      fields: { id: "q", kind: "conflict", owner: "unassigned", status: "open", opened: "2026-11-22", source: "raw/acme/2026-06-01/policy.md#returns" },
      sources: ["raw/acme/2026-06-01/policy.md#returns"],
      about: ["acme/policies/returns", "acme/topics/x"],
      note: "They differ.",
    }]);
  });

  it("has no items when nothing is open", () => {
    expect(parseQuestions("# Open questions\n\nNone.\n")).toEqual([]);
  });

  it("keeps a list inside the note as part of the note", () => {
    const [q] = parseQuestions(`${question()}\n- status: closed\n`);
    expect(q!.fields.status).toBe("open");
    expect(q!.note).toContain("- status: closed");
  });
});

describe("lint on open questions", () => {
  it("passes a complete item, and a gap with no source", async () => {
    expect(await errors(file(question()))).toEqual([]);
    expect(await errors(file(question({ kind: "gap", source: "none" })))).toEqual([]);
  });

  it("fails an item with a missing or empty field", async () => {
    for (const f of QUESTION_FIELDS) {
      expect(await errors(file(question({ [f]: null }))), f).toEqual(["question-field"]);
      expect(await errors(file(question({ [f]: "" }))), f).toEqual(["question-field"]);
    }
  });

  it("fails a status only a person can give, a wrong kind, a bad date and a repeated id", async () => {
    expect(await errors(file(question({ status: "closed" })))).toEqual(["question-status"]);
    expect(await errors(file(question({ kind: "maybe" })))).toEqual(["question-kind"]);
    expect(await errors(file(question({ opened: "last week" })))).toEqual(["bad-date"]);
    expect(await errors(file(question() + question()))).toEqual(["question-id"]);
  });

  it("fails a source of another company, one that isn't there, and none on anything but a gap", async () => {
    expect(await errors(file(question({ source: "raw/other/2026-01-01/policy.md" })))).toEqual(["cross-tenant-source"]);
    expect(await errors(file(question({ source: "raw/acme/2026-06-01/gone.md" })))).toEqual(["missing-source"]);
    expect(await errors(file(question({ source: "none" })))).toEqual(["question-source"]);
  });

  it("fails when an open conflict or a flagged source goes without an item of its own kind", async () => {
    const about = "[[acme/conflicts/k]]";
    const conflict = {
      "wiki/acme/conflicts/k.md": page({ id: "acme/conflicts/k", type: "conflict", title: "K", sources: [], between: ["acme/clauses/return-window@v1", "acme/clauses/return-window@v2"], kind: "contradiction", resolution: "open" }, "K."),
    };
    expect(await errors({ ...conflict, ...file(question({ about })) })).toEqual([]);
    expect(await errors({ ...conflict, ...file(question({ kind: "gap", about })) })).toEqual(["unfiled"]);
    expect(await errors({ ...conflict, ...file(question()) })).toContain("unfiled");

    const id = "acme/sources/2026-06-01-policy";
    for (const flag of [...Object.keys(FLAG_KIND), "something-new"]) {
      const raw = "raw/acme/2026-06-01/policy.md";
      const flagged = { [`wiki/${id}.md`]: page({ id, type: "source", title: "Policy (Jun)", sources: [raw], raw_path: raw, format: "md", drop_date: "2026-06-01", flags: [flag] }, "Feeds [[acme/policies/returns]].") };
      expect(await errors(flagged), flag).toEqual(["unfiled"]);
      expect(await errors({ ...flagged, ...file(question({ kind: FLAG_KIND[flag] ?? "gap", about: `[[${id}]]` })) }), flag).toEqual([]);
    }
  });
});
