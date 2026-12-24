/** What a person's own company says while there is nothing to answer from (docs/specs/empty-pages.md). The pages are checked by tests/storybook/empty-pages.spec.ts. */
import { describe, expect, it } from "vitest";
import { liveFailureOf } from "../../components/ask/outcome.ts";
import type { Setup, SetupDocument } from "../../components/documents/documents.ts";
import { emptyFor, unreadLine } from "../../components/documents/empty.ts";
import { nameInside } from "../../components/shell/sections.ts";

const doc = (name: string, state: SetupDocument["state"], reason: SetupDocument["reason"] = null): SetupDocument => ({ name, state, reason, rules: 0, older: 0, gone: 0, left_out: 0, disagrees_with: [], picture_pages: [] });
const setup = (state: Setup["state"], documents: SetupDocument[], answers = false): Setup => ({ state, documents, answers, not_compared: null, spent_usd: 0 });
const READ = doc("terms.pdf", "read");

describe("why a page is empty", () => {
  it("tells no documents, still reading and documents that can't be used apart", () => {
    expect(emptyFor("ask", setup("empty", []))).toEqual({ note: "No documents yet, so there is nothing to answer from.", action: { label: "Add documents" } });
    for (const state of ["reading", "comparing"] as const)
      expect(emptyFor("ask", setup(state, [READ]))).toEqual({ note: "Canon is still reading your documents. You can ask when it is done.", action: { label: "See how far it is", quiet: true } });
    for (const state of ["waiting", "ready", "failed"] as const)
      expect(emptyFor("ask", setup(state, [READ]))).toEqual({ note: "Canon can't use your documents yet, so there is nothing to answer from.", action: { label: "Go to Documents" } });
  });

  it("is nothing while Canon can answer, also from before newer documents", () => {
    for (const state of ["ready", "reading", "comparing", "failed"] as const) expect(emptyFor("ask", setup(state, [READ], true))).toBeNull();
  });
});

it("a company is \"your company\" inside a sentence, and an example company keeps its name", () => {
  expect(nameInside({ id: "mine", name: "Your company" })).toBe("your company");
  expect(nameInside({ id: "halden-goods", name: "Halden Goods" })).toBe("Halden Goods");
});

describe("the documents that couldn't be read", () => {
  const line = (...documents: SetupDocument[]) => unreadLine(setup("ready", [READ, ...documents], true));
  const [a, b, c] = ["a.pdf", "b.pdf", "c.pdf"].map((name) => doc(name, "not-read", "pictures")) as [SetupDocument, SetupDocument, SetupDocument];

  it("are named up to two, and counted from three", () => {
    expect(line()).toBeNull();
    expect(line(a)).toBe("a.pdf couldn't be read, so Canon can't say what's in it.");
    expect(line(a, b)).toBe("a.pdf and b.pdf couldn't be read, so Canon can't say what's in them.");
    expect(line(a, b, c)).toBe("3 documents couldn't be read, so Canon can't say what's in them.");
  });

  it("leave out one that had no rules or is only next, and list one the money ran out for", () => {
    expect(line(doc("logo.html", "not-read", "no-rules"), doc("next.pdf", "waiting"))).toBeNull();
    expect(line(doc("late.pdf", "waiting", "daily-budget"))).toContain("late.pdf");
    expect(line(doc("late.pdf", "waiting", "setup-budget"))).toContain("late.pdf");
  });
});

it("a question asked with nothing to answer from says so, for the page to look again", () => {
  for (const state of ["no_documents", "still_reading"] as const) expect(liveFailureOf({ ok: false, status: 409, state, error: "Not yet." }, 0).notYet).toBe(true);
  expect(liveFailureOf({ ok: false, status: 409, state: "busy", error: "Not yet." }, 0).notYet).toBeUndefined();
});
