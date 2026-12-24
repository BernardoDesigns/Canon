/** The sample documents (docs/specs/sample-documents.md): what is saved in samples/, and a company filled from it. */
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockProvider } from "../../engine/models/mock.ts";
import type { StructuredProvider } from "../../engine/models/types.ts";
import { ROOT } from "../../engine/paths.ts";
import type { Saved } from "../../engine/setup-state.ts";
import { SAMPLE_DOCUMENTS } from "../../stories/documents/samples.ts";

const structured = vi.fn(mockProvider.structured);
vi.mock("../../engine/models/index.ts", () => ({ getStructuredProvider: async (): Promise<StructuredProvider> => ({ name: "anthropic", structured }) }));
const { getSetup, load, ownCompany, ownFolder } = await import("../../engine/setup-state.ts");
const { addSamples, startOver, startSetup } = await import("../../engine/setup.ts");
const { documentText } = await import("../../engine/read.ts");
const { normalize } = await import("../../engine/text.ts");
const { recordSpend, spentToday } = await import("../../engine/models/cost.ts");
const { loadWiki } = await import("../../engine/wiki.ts");

const SAMPLES = path.join(ROOT, "samples/larkspur-climbing");
const saved = JSON.parse(readFileSync(path.join(SAMPLES, "saved/setup.json"), "utf8")) as Saved;
const sample = (name: string) => path.join(SAMPLES, "start-here", name);
const ADA = "ada@example.com";
let root: string;
let dir: string;
beforeEach(() => {
  structured.mockClear();
  root = mkdtempSync(path.join(tmpdir(), "canon-samples-"));
  dir = ownFolder(ADA, root);
});
const pages = async () => {
  const own = await ownCompany(ADA, root);
  return (await loadWiki(own.id, own.root)).pages;
};

describe("the saved results", () => {
  it("belong to the six documents beside them", () => {
    expect(saved.documents.map((d) => d.name)).toEqual(SAMPLE_DOCUMENTS.map((d) => d.name));
    for (const d of saved.documents) expect(createHash("sha256").update(readFileSync(sample(d.name))).digest("hex"), d.name).toBe(d.sha256);
  });

  it("every rule quotes its sample document word for word", async () => {
    let checked = 0;
    for (const d of saved.documents) {
      const read = await documentText(sample(d.name));
      const words = "text" in read ? normalize(read.text) : "";
      for (const { quote } of d.reading?.rules ?? []) {
        expect(words, `${d.name}: ${quote}`).toContain(normalize(quote));
        checked++;
      }
    }
    expect(checked).toBe(213);
  });
});

describe("adding the samples", () => {
  it("fills an empty company, without the model and with the day's money gone", async () => {
    await recordSpend(5, root);
    const spent = await spentToday(root);
    expect(await addSamples(dir, root)).toBe("done");
    expect(await getSetup(dir)).toEqual({ state: "ready", answers: true, documents: SAMPLE_DOCUMENTS, not_compared: null, spent_usd: 0, samples: "2026-12-24" });
    expect(structured).not.toHaveBeenCalled();
    expect(await spentToday(root)).toBe(spent);
    const today = new Date().toISOString().slice(0, 10);
    for (const d of (await load(dir)).documents) {
      expect(d.added).toBe(today);
      expect(d.path).toContain(`/${today}/`);
      expect(existsSync(path.join(dir, d.path)), d.path).toBe(true);
    }
  });

  it("has every quote the starter questions need, and both planted disagreements", async () => {
    await addSamples(dir, root);
    const all = await pages();
    const quotes = all.flatMap((p) => p.quote ?? []).map(normalize);
    const { questions } = JSON.parse(readFileSync(path.join(SAMPLES, "questions.json"), "utf8")) as { questions: { set: string; q: string; quotes: [string, string][] }[] };
    const starters = questions.filter((q) => q.set === "start-here");
    expect(starters).toHaveLength(14);
    for (const { q, quotes: needs } of starters) for (const [, needed] of needs) expect(quotes.some((quote) => quote.includes(normalize(needed))), `${q}: ${needed}`).toBe(true);
    const conflicts = all.filter((p) => p.data.type === "conflict").map((p) => String(p.data.title));
    expect(conflicts.some((t) => /cancellation notice/i.test(t))).toBe(true);
    expect(conflicts.some((t) => /injury freeze/i.test(t))).toBe(true);
  });

  it("leaves a company that has documents as it is, and refuses one that is being read", async () => {
    const run = await startSetup(dir, [{ name: "shed.md", bytes: new TextEncoder().encode("The shed is open to every member.") }], root);
    expect(await addSamples(dir, root)).toBe("busy");
    if (run !== "busy") await run.done;
    const before = await getSetup(dir);
    expect(await addSamples(dir, root)).toBe("done");
    expect(await getSetup(dir)).toEqual(before);
    expect(before.samples).toBeUndefined();
  });

  it("once when asked twice at the same moment", async () => {
    const first = addSamples(dir, root);
    expect(await addSamples(dir, root)).toBe("done");
    expect((await getSetup(dir)).state, "the second waits for the first").toBe("ready");
    expect(await first).toBe("done");
    expect((await getSetup(dir)).documents).toHaveLength(6);
  });

  it("says at every moment that these are samples", async () => {
    const adding = addSamples(dir, root);
    const seen: Awaited<ReturnType<typeof getSetup>>[] = [];
    let going = true;
    void adding.finally(() => (going = false));
    while (going) {
      seen.push(await getSetup(dir));
      await new Promise((resolve) => setImmediate(resolve));
    }
    const busy = seen.filter((s) => s.state !== "empty" && s.state !== "ready");
    expect(busy.length).toBeGreaterThan(0);
    expect(busy.filter((s) => !s.samples || s.documents.length !== 6)).toEqual([]);
  });

  it("takes a person's own document beside them: only that one is read, and then all are compared", async () => {
    await addSamples(dir, root);
    const own = { name: "shed.md", bytes: new TextEncoder().encode("The shed is open to every member.") };
    const again = { name: "copy.md", bytes: new Uint8Array(readFileSync(sample("front-desk-notes.md"))) };
    const refused = await startSetup(dir, [again], root);
    if (refused === "busy") throw new Error("busy");
    let phase = "";
    refused.watch((now) => (phase = now.state));
    expect(phase, "nothing is added, so nothing is said to be").toBe("ready");
    await refused.done;
    expect(refused.refused).toEqual([{ name: "copy.md", reason: "already-added" }]);
    expect((await getSetup(dir)).samples, "still only samples").toBe("2026-12-24");
    expect(structured).not.toHaveBeenCalled();
    const run = await startSetup(dir, [own], root);
    if (run === "busy") throw new Error("busy");
    await run.done;
    const now = await getSetup(dir);
    expect(structured).toHaveBeenCalledTimes(2);
    expect(now.documents).toHaveLength(7);
    expect(now).toMatchObject({ state: "ready", answers: true, not_compared: null });
    expect(now.samples).toBeUndefined();
  });

  it("goes with \"Start over\", and can come back", async () => {
    await addSamples(dir, root);
    await startOver(dir);
    expect(await getSetup(dir)).toMatchObject({ state: "empty", documents: [] });
    expect(await addSamples(dir, root)).toBe("done");
    expect((await getSetup(dir)).samples).toBe("2026-12-24");
  });
});
