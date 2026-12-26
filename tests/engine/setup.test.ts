import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordSpend, spentToday } from "../../engine/models/cost.ts";
import { mockProvider } from "../../engine/models/mock.ts";
import { ModelCallError, type ModelProvider, type StructuredProvider, type StructuredRequest } from "../../engine/models/types.ts";
import { ROOT } from "../../engine/paths.ts";

let provider: StructuredProvider = mockProvider;
let badPages = false;
vi.mock("../../engine/models/index.ts", () => ({ getStructuredProvider: async () => provider }));
vi.mock("../../engine/lint.ts", async (original) => {
  const actual = await original<typeof import("../../engine/lint.ts")>();
  return { ...actual, lintTenant: async (...a: Parameters<typeof actual.lintTenant>) => (badPages ? [{ level: "error", rule: "test", page: "x", message: "x" }] : actual.lintTenant(...a)) };
});
const { getSetup, isBusy, MAX_DOCUMENT_BYTES, ownCompany, ownFolder, SETUP_BUDGET_USD, shared } = await import("../../engine/setup-state.ts");
const { startOver, startSetup } = await import("../../engine/setup.ts");
const { respond } = await import("../../engine/respond.ts");
const { loadWiki } = await import("../../engine/wiki.ts");

const ADA = "ada@example.com";
let root: string;
let dir: string;
beforeEach(() => {
  provider = mockProvider;
  badPages = false;
  root = mkdtempSync(path.join(tmpdir(), "canon-setup-"));
  dir = ownFolder(ADA, root);
});

const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) });
const real = (from: string) => ({ name: path.basename(from), bytes: new Uint8Array(readFileSync(path.join(ROOT, from))) });
const bikes = (n: number, from = 0) => Array.from({ length: n }, (_, i) => file(`rules-${from + i}.md`, `Shed ${from + i} is open to every member.`));
const quotes = async () => {
  const own = await ownCompany(ADA, root);
  return (await loadWiki(own.id, own.root)).pages.flatMap((p) => p.quote ?? []);
};
async function run(files: { name: string; bytes: Uint8Array }[] = []) {
  const started = await startSetup(dir, files, root);
  if (started === "busy") throw new Error("busy");
  const seen: string[] = [];
  started.watch((s) => seen.push(s.state));
  await started.done;
  return { ...started, seen, now: await getSetup(dir) };
}

/** A live model that finds every sentence, at a price. `answer` can hold a reply back or break it. */
function live(output_tokens = 100, answer: (r: StructuredRequest, n: number) => unknown = () => undefined) {
  const requests: StructuredRequest[] = [];
  const at = { now: 0, most: 0 };
  provider = {
    name: "anthropic",
    async structured(r) {
      const n = requests.push(r);
      at.most = Math.max(at.most, ++at.now);
      try {
        const reply = await answer(r, n);
        await new Promise((done) => setTimeout(done, 5));
        if (reply instanceof Error) throw reply;
        return { data: r.standIn(), usage: { input_tokens: 100, output_tokens: Math.min(output_tokens, r.maxOutputTokens), cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } };
      } finally {
        at.now--;
      }
    },
  };
  const comparing = (r: StructuredRequest) => r.maxOutputTokens === 4000;
  return { requests, at, reads: () => requests.filter((r) => !comparing(r)).length, compares: () => requests.filter(comparing).length };
}
const isCompare = (r: StructuredRequest) => r.maxOutputTokens === 4000;

/** Quotes the best match, whatever it says. */
const answering: ModelProvider = {
  name: "mock",
  async complete(r) {
    const c = r.context[0]!;
    return { draft: { answer: c.quote, citations: [{ clause_id: c.id, quote: c.quote }], confidence: "high", escalate: false, escalate_reason: null }, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, batch: false };
  },
  async completeMany() {
    throw new Error("not used");
  },
};

describe("adding documents", () => {
  it("starts empty, and ends with pages from every kind of file", async () => {
    expect(await getSetup(dir)).toEqual({ state: "empty", answers: false, documents: [], not_compared: null, spent_usd: 0 });
    const { now, seen, refused } = await run([real("raw/halden-goods/2026-11-20/terms-of-service.md"), real("raw/halden-goods/2026-11-20/shipping.html"), real("raw/halden-goods/2026-11-20/privacy-policy.pdf"), real("tests/engine/fixtures/locker-rules.docx"), real("tests/engine/fixtures/picture.pdf")]);
    expect(refused).toEqual([]);
    expect(now.state).toBe("ready");
    expect(now.answers).toBe(true);
    expect(now.documents.map((d) => d.state)).toEqual(["read", "read", "read", "read", "not-read"]);
    expect(now.documents[4]).toMatchObject({ reason: "pictures", picture_pages: [1] });
    expect([seen[0], seen.includes("comparing"), seen.at(-1)]).toEqual(["reading", true, "ready"]);
    expect((await quotes()).length).toBeGreaterThan(4);
    expect(await spentToday(root)).toBe(0);
  });

  it("names each file that doesn't fit, and takes the rest", async () => {
    const big = { name: "big.md", bytes: new Uint8Array(MAX_DOCUMENT_BYTES + 1) };
    const { refused, now } = await run([...bikes(9), big, file("sheet.xlsx", "x"), { ...bikes(1)[0]!, name: "copy.md" }, ...bikes(2, 9)]);
    expect(refused).toEqual([{ name: "big.md", reason: "too-big" }, { name: "sheet.xlsx", reason: "unsupported" }, { name: "copy.md", reason: "already-added" }, { name: "rules-10.md", reason: "too-many" }]);
    expect(now.documents).toHaveLength(10);
  });

  it("never uses a file's name as a path, or takes one for a person's saved answer", async () => {
    const long = `${"n".repeat(252)}.md`;
    const names = ["../../../escape.md", "answer-refunds.md", long, "料金.md", ".md"];
    const { now, refused } = await run(names.map((n, i) => file(n, `Shed ${i} is open to every member.`)));
    expect(refused.map((r) => r.name)).toEqual([".md"].filter((n) => refused.some((r) => r.name === n)));
    expect(now.documents.map((d) => d.name)).toEqual(names.slice(0, now.documents.length));
    expect(now.state).toBe("ready");
    const day = path.join(dir, "raw/mine", new Date().toISOString().slice(0, 10));
    expect(readdirSync(day).every((n) => /^\d+[a-z0-9-]*\.md$/.test(n))).toBe(true);
    expect(readdirSync(root).sort()).toEqual([".canon-private"]);
    expect(dir).not.toContain("ada");
  });

  it("refuses more while it is reading", async () => {
    let go: (() => void) | undefined;
    live(100, () => new Promise<void>((r) => (go = r)));
    const first = await startSetup(dir, bikes(1), root);
    expect(await startSetup(dir, bikes(1, 1), root)).toBe("busy");
    expect(isBusy(dir)).toBe(true);
    await vi.waitFor(async () => expect((await getSetup(dir)).documents[0]!.state).toBe("reading"));
    // "reading" is written before the document is sent. On a slow machine there was nothing to let go of yet.
    await vi.waitFor(() => expect(go).toBeDefined());
    go!();
    await (first as { done: Promise<void> }).done;
    expect((await getSetup(dir)).documents).toHaveLength(1);
    expect(isBusy(dir)).toBe(false);
  });
});

describe("reading", () => {
  it("reads two at once, and one that fails never stops the others", async () => {
    // The first two wait for each other. On a slow machine the first was done before the second was sent.
    let meet = () => {};
    const both = new Promise<void>((resolve) => (meet = resolve));
    const model = live(100, async (r, n) => {
      if (n === 2) meet();
      if (n <= 2) await both;
      return r.prompt.includes("Shed 1 ") ? new ModelCallError("lost", "gone") : undefined;
    });
    const { now } = await run(bikes(6));
    expect(model.at.most).toBe(2);
    expect(now.documents.map((d) => d.state)).toEqual(["read", "not-read", "read", "read", "read", "read"]);
    expect(now.documents[1]!.reason).toBe("failed");
  });

  it("reads again only what failed, and never pays twice", async () => {
    let broken = true;
    const model = live(100, (r) => (broken && r.prompt.includes("Shed 1 ") ? new ModelCallError("lost", "gone") : undefined));
    await run([...bikes(3), file("blank.md", " ")]);
    expect(model.reads()).toBe(3);
    broken = false;
    const { now } = await run();
    expect(model.reads()).toBe(4);
    expect(now.documents.map((d) => d.state)).toEqual(["read", "read", "read", "not-read"]);
    expect(await quotes()).toHaveLength(3);
    await run();
    expect([model.reads(), model.compares()]).toEqual([4, 2]);
  });

  it("shows what a stopped server left as waiting, and carries on from there", async () => {
    const model = live();
    await run(bikes(2));
    const at = path.join(dir, "setup.json");
    const saved = JSON.parse(readFileSync(at, "utf8"));
    Object.assign(saved.documents[1], { state: "reading", reading: null });
    writeFileSync(at, JSON.stringify(saved));
    expect((await getSetup(dir)).documents.map((d) => d.state)).toEqual(["read", "waiting"]);
    const { now } = await run();
    expect(now.documents.map((d) => d.state)).toEqual(["read", "read"]);
    expect(model.reads()).toBe(3);
  });

  it("knows every file it took before it opens the first one", async () => {
    const started = await startSetup(dir, bikes(3), root);
    const saved = JSON.parse(readFileSync(path.join(dir, "setup.json"), "utf8"));
    expect(saved.documents.map((d: { state: string }) => d.state)).toEqual(["waiting", "waiting", "waiting"]);
    await (started as { done: Promise<void> }).done;
  });

  it("goes on when a file is built to take forever", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { now } = await run([file("slow.md", "<img ".repeat(400_000)), ...bikes(1)]);
    quiet.mockRestore();
    expect(now.documents.map((d) => [d.state, d.reason])).toEqual([["not-read", "damaged"], ["read", null]]);
  }, 20_000);

  it("reads documents added later on their own, then compares all of them", async () => {
    const model = live();
    await run(bikes(2));
    await run(bikes(1, 2));
    expect([model.reads(), model.compares()]).toEqual([3, 2]);
    expect(model.requests.at(-1)!.prompt).toContain("Shed 0 ");
  });
});

describe("comparing", () => {
  const clash = { versions: [], disagreements: [{ rules: ["1.1", "2.1"], kind: "contradiction", reason: "They differ." }] };
  it("keeps what was found when a later comparison fails, says so, and tries again", async () => {
    let compares = 0;
    const model = live(100, (r) => {
      if (!isCompare(r)) return;
      compares++;
      if (compares === 2) return new ModelCallError("lost", "gone");
      r.standIn = () => clash;
    });
    expect((await run(bikes(2))).now.documents.map((d) => d.disagrees_with)).toEqual([["rules-1.md"], ["rules-0.md"]]);
    const { now } = await run(bikes(1, 2));
    expect(now).toMatchObject({ state: "ready", not_compared: { reason: "failed", documents: ["rules-2.md"] } });
    expect(now.documents[0]!.disagrees_with).toEqual(["rules-1.md"]);
    expect(await quotes()).toHaveLength(3);
    expect((await run()).now.not_compared).toBeNull();
    expect(model.reads()).toBe(3);
  });

  it("points at the right document when one before it couldn't be read", async () => {
    live(100, (r) => void (isCompare(r) && (r.standIn = () => ({ ...clash, disagreements: [{ ...clash.disagreements[0]!, rules: ["2.1", "3.1"] }] }))));
    const { now } = await run([file("blank.md", " "), ...bikes(2)]);
    expect(now.documents.map((d) => d.disagrees_with)).toEqual([[], ["rules-1.md"], ["rules-0.md"]]);
  });
});

describe("spending", () => {
  it("stops at 50¢, keeps what it read, and says which money ran out", async () => {
    const model = live(10_000); // About 10¢ each.
    const { now } = await run(bikes(8));
    const read = now.documents.filter((d) => d.state === "read").length;
    expect(read).toBeGreaterThan(1);
    expect(read).toBeLessThan(8);
    expect(now.spent_usd).toBeLessThanOrEqual(SETUP_BUDGET_USD);
    expect(now.documents.filter((d) => d.state === "waiting").every((d) => d.reason === "setup-budget")).toBe(true);
    expect(model.compares()).toBe(1);
    expect(now).toMatchObject({ state: "ready", answers: true });
    expect(await spentToday(root)).toBeCloseTo(now.spent_usd, 5);
    const before = model.reads();
    expect((await run()).now.spent_usd).toBe(now.spent_usd);
    expect(model.reads()).toBe(before);
  });

  it("never goes past the day's $2, for two people at once", async () => {
    await recordSpend(1.6, root);
    const model = live(15_000);
    const other = ownFolder("bo@example.com", root);
    const both = await Promise.all([startSetup(dir, bikes(5), root), startSetup(other, bikes(5), root)]);
    await Promise.all(both.map((s) => (s as { done: Promise<void> }).done));
    expect(await spentToday(root)).toBeLessThanOrEqual(2);
    expect(model.reads()).toBeGreaterThan(0);
    const waiting = [...(await getSetup(dir)).documents, ...(await getSetup(other)).documents].filter((d) => d.state === "waiting");
    expect(waiting.some((d) => d.reason === "daily-budget")).toBe(true);
  });

  it("keeps a reply that was already paid for when something else goes wrong", async () => {
    const ledger = path.join(root, ".canon-cache/usage", `${new Date().toISOString().slice(0, 10)}.json`);
    // The day's ledger can't be read while the second of two replies is still on its way.
    let breakLedger = () => {};
    const broken = new Promise<void>((resolve) => (breakLedger = resolve));
    const model = live(100, async (_, n) => {
      if (n > 2) return;
      const held = shared.reserved;
      await broken;
      if (n === 1) return;
      // The first reply gives back what it had set aside once its cost couldn't be written down.
      await vi.waitFor(() => expect(shared.reserved).toBeLessThan(held), { interval: 1, timeout: 10_000 });
      rmSync(ledger, { recursive: true });
    });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const going = run(bikes(3));
    await vi.waitFor(() => expect(model.requests).toHaveLength(2), { timeout: 10_000 });
    mkdirSync(ledger, { recursive: true });
    breakLedger();
    await going;
    quiet.mockRestore();
    const before = model.reads();
    const { now } = await run();
    expect(now.documents.map((d) => d.state)).toEqual(["read", "read", "read"]);
    // The two go out together, so either can be second. That one is read once, and once in the comparison.
    const second = /Shed \d /.exec(model.requests[1]!.prompt)![0];
    expect(model.requests.filter((r) => r.prompt.includes(second))).toHaveLength(2);
    expect(model.reads()).toBeGreaterThan(before);
  });

  it("sends nothing when the day's money is gone", async () => {
    await recordSpend(2, root);
    const model = live();
    const { now } = await run(bikes(2));
    expect(model.requests).toHaveLength(0);
    expect(now).toMatchObject({ state: "waiting", answers: false });
  });
});

describe("pages", () => {
  it("makes them from the text it read, without opening a file again", async () => {
    await run([real("tests/engine/fixtures/locker-rules.docx")]);
    const before = await quotes();
    const day = path.join(dir, "raw/mine", new Date().toISOString().slice(0, 10));
    writeFileSync(path.join(day, readdirSync(day)[0]!), "not a Word file any more");
    expect((await run()).now.state).toBe("ready");
    expect(await quotes()).toEqual(before);
    expect(before.length).toBeGreaterThan(0);
  });

  it("keeps the pages from before when the new ones don't pass lint", async () => {
    await run(bikes(2));
    badPages = true;
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { now } = await run(bikes(1, 2));
    quiet.mockRestore();
    expect(now).toMatchObject({ state: "failed", answers: true });
    expect(await quotes()).toHaveLength(2);
    badPages = false;
    expect((await run()).now.state).toBe("ready");
    expect(await quotes()).toHaveLength(3);
  });
});

describe("start over", () => {
  it("empties the company, and only that one", async () => {
    live(10_000);
    const other = ownFolder("bo@example.com", root);
    await ((await startSetup(other, bikes(1), root)) as { done: Promise<void> }).done;
    await run(bikes(2));
    const day = await spentToday(root);
    await startOver(dir);
    expect(await getSetup(dir)).toMatchObject({ state: "empty", documents: [], spent_usd: 0 });
    expect(existsSync(dir)).toBe(false);
    expect((await getSetup(other)).documents).toHaveLength(1);
    expect(await spentToday(root)).toBe(day);
  });

  it("stops a reading that is going on, which can't write anything back", async () => {
    let go = () => {};
    const { requests } = live(10_000, (_, n) => (n === 1 ? new Promise<void>((r) => (go = r)) : undefined));
    const first = (await startSetup(dir, bikes(1), root)) as { done: Promise<void> };
    // Its state says "reading" a moment before the model is asked, and it is the first question that is held.
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    await startOver(dir);
    expect(existsSync(dir)).toBe(false);
    const { now } = await run(bikes(1, 5));
    go();
    await first.done;
    expect(await getSetup(dir)).toEqual(now);
    expect(now.documents.map((d) => d.name)).toEqual(["rules-5.md"]);
    expect(await spentToday(root)).toBeCloseTo(2 * 0.1002, 5);
  });

  it("never answers from what was there before", async () => {
    const ask = async () => {
      const own = await ownCompany(ADA, root);
      return (await respond(own.id, "What does a day pass cost?", new Date().toISOString().slice(0, 10), { root: own.root, ledger: root, provider: answering })).citations.map((c) => c.quote);
    };
    await run([file("prices.md", "A day pass costs 22 dollars.")]);
    expect(await ask()).toEqual(["A day pass costs 22 dollars."]);
    await startOver(dir);
    await run([file("prices.md", "A day pass costs 5 dollars.")]);
    expect(await ask()).toEqual(["A day pass costs 5 dollars."]);
  });

  it("is busy until every file is gone, so nothing added meanwhile is lost or left behind", async () => {
    await run(bikes(10));
    const emptying = startOver(dir);
    expect(await startSetup(dir, bikes(1, 20), root)).toBe("busy");
    await emptying;
    expect([isBusy(dir), existsSync(dir)]).toEqual([false, false]);
    const adding = startSetup(dir, bikes(1, 30), root); // Emptied before it is loaded.
    await startOver(dir);
    expect(await adding).toBe("busy");
    expect(existsSync(dir)).toBe(false);
  });

  it("doesn't try a refused document again once it is emptied", async () => {
    // Refused only once the emptying has begun, so a slow machine can't try again before it.
    let refuse = () => {};
    const emptying = new Promise<void>((resolve) => (refuse = resolve));
    const model = live(100, async () => {
      await emptying;
      return new ModelCallError("temporary", "busy", { retryAfterMs: 0 });
    });
    const started = (await startSetup(dir, bikes(1), root)) as { done: Promise<void> };
    await vi.waitFor(() => expect(model.requests).toHaveLength(1));
    const emptied = startOver(dir);
    refuse();
    await emptied;
    await started.done;
    expect(model.requests).toHaveLength(1);
    expect(await spentToday(root)).toBe(0);
  });

  it("sends nothing more once it is emptied, not even the comparison", async () => {
    const model = live();
    const started = (await startSetup(dir, bikes(2), root)) as Exclude<Awaited<ReturnType<typeof startSetup>>, "busy">;
    let emptied: Promise<void> | undefined;
    started.watch((s) => void (s.state === "comparing" && (emptied ??= startOver(dir))));
    await started.done;
    await emptied;
    expect(emptied).toBeDefined();
    expect(model.compares()).toBe(0);
  });
});
