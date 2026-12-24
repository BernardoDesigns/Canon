import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { recordSpend, spentToday } from "../../engine/models/cost.ts";
import { EMPTY, getSetup, OWN, ownCompany, ownFolder, type Saved, type SavedDocument } from "../../engine/setup-state.ts";

const root = mkdtempSync(path.join(tmpdir(), "canon-state-"));
const rule = (quote: string) => ({ title: quote, topic: "Bikes", quote, summary: quote, effective_from: null });
const doc = (n: number, more: Partial<SavedDocument> = {}): SavedDocument => ({
  path: `raw/mine/2026-12-24/${n}.md`, name: `rules-${n}.md`, added: "2026-12-24", sha256: String(n), text: null, state: "read", waits: null,
  reading: { reason: null, rules: [rule(`Shed ${n} is open.`), rule(`Shed ${n} is dry.`)], dropped: 0, instructions: [], date: null, picturePages: [], cost_usd: 0 }, ...more,
});
/** What is shown for a company saved like this. */
async function shown(email: string, saved: Partial<Saved>) {
  const dir = ownFolder(email, root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "setup.json"), JSON.stringify({ ...EMPTY, ...saved }));
  return getSetup(dir);
}

describe("where a person's company stands", () => {
  it("gives each person one folder, with no email in it", () => {
    expect(ownFolder(" Ada@Example.com ", root)).toBe(ownFolder("ada@example.com", root));
    expect(ownFolder("ada@example.com", root)).not.toBe(ownFolder("bo@example.com", root));
    expect(ownFolder("ada@example.com", root)).toMatch(/\.canon-private\/[0-9a-f]{64}$/);
  });

  it("is empty until something is added", async () => {
    expect(await getSetup(ownFolder("new@example.com", root))).toEqual({ state: "empty", answers: false, documents: [], not_compared: null, spent_usd: 0 });
    expect(await ownCompany("new@example.com", root)).toMatchObject({ id: OWN, root: expect.stringMatching(/pages-0$/) });
  });

  it("counts older and gone rules, the ones left out, and names who disagrees", async () => {
    const at = (d: number, r: number) => ({ doc: d, rule: r });
    const now = await shown("counts@example.com", {
      pages: 1,
      documents: [doc(0), doc(1), doc(2, { reading: { ...doc(2).reading!, dropped: 3, picturePages: [2] } })],
      compared: [0, 1, 2].map((n) => doc(n).path),
      comparison: { reason: null, changed: [{ rule: at(0, 0), by: [at(1, 0)], effective_to: "2025-12-31" }], gone: [{ rule: at(0, 1), effective_to: "2025-12-31" }], disagreements: [{ rules: [at(1, 1), at(2, 1)], kind: "contradiction", title: "x", reason: "x" }], partlyRead: [], dropped: 0, cost_usd: 0 },
    });
    expect(now).toMatchObject({ state: "ready", answers: true, not_compared: null });
    expect(now.documents.map((d) => [d.rules, d.older, d.gone, d.left_out, d.disagrees_with, d.picture_pages])).toEqual([[2, 1, 1, 0, [], []], [2, 0, 0, 0, ["rules-2.md"], []], [2, 0, 0, 3, ["rules-1.md"], [2]]]);
  });

  it("shows what was being read when the server stopped as waiting, and why the rest waits", async () => {
    const now = await shown("stopped@example.com", { documents: [doc(0, { state: "reading", reading: null }), doc(1, { state: "waiting", waits: "setup-budget", reading: null })] });
    expect(now.state).toBe("waiting");
    expect(now.documents.map((d) => [d.state, d.reason])).toEqual([["waiting", null], ["waiting", "setup-budget"]]);
  });

  it("says which documents weren't compared", async () => {
    const now = await shown("half@example.com", { pages: 2, documents: [doc(0), doc(1)], compared: [doc(0).path], notCompared: "failed" });
    expect(now.not_compared).toEqual({ reason: "failed", documents: ["rules-1.md"] });
  });

  it("says so too when the server stopped while comparing documents added later, and not when there was nothing to compare", async () => {
    const stopped = await shown("cut@example.com", { pages: 1, documents: [doc(0), doc(1), doc(2)], compared: [doc(0).path, doc(1).path] });
    expect(stopped).toMatchObject({ state: "ready", answers: true, not_compared: { reason: "failed", documents: ["rules-2.md"] } });
    // The first company was one document, which has nothing to be compared with.
    expect((await shown("second@example.com", { pages: 1, documents: [doc(0), doc(1)] })).not_compared).toEqual({ reason: "failed", documents: ["rules-0.md", "rules-1.md"] });
    expect((await shown("one@example.com", { pages: 1, documents: [doc(0)] })).not_compared).toBeNull();
    expect((await shown("one-of-two@example.com", { pages: 1, documents: [doc(0), doc(1, { state: "not-read", reading: { ...doc(1).reading!, reason: "pictures", rules: [] } })] })).not_compared).toBeNull();
  });
});

describe("the day's spending", () => {
  it("can be read at any moment while it is being written", async () => {
    const adding = Promise.all(Array.from({ length: 40 }, () => recordSpend(0.01, root)));
    let done = false;
    void adding.then(() => (done = true));
    while (!done) {
      expect(await spentToday(root)).toBeGreaterThanOrEqual(0);
      await new Promise((r) => setImmediate(r));
    }
    expect(await spentToday(root)).toBeCloseTo(0.4, 5);
  });
});
