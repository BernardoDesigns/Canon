import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { CONFLICT_KINDS } from "../../engine/conflicts.ts";
import { assertBudget,DAILY_BUDGET_REASON, recordSpend } from "../../engine/models/cost.ts";
import type { AnswerDraft, ModelProvider, ModelRequest } from "../../engine/models/types.ts";
import { checkGrounding, clearDedupe, prepare, respond } from "../../engine/respond.ts";
import { citeSources, questionTerms, retrieve } from "../../engine/retrieve.ts";
import { makeFixture, page } from "./fixture.ts";

const ctx = [
  { id: "t/clauses/a@v1", title: "A", quote: "Refunds are processed within 10 business days of receipt.", source: "raw/t/x.md", sources: ["raw/t/x.md"], effective_from: "2026-01-01", effective_to: null, conflict: "t/conflicts/k" },
  { id: "t/clauses/b@v1", title: "B", quote: "Refunds are issued within 5 days of us receiving your return.", source: "raw/t/y.md", sources: ["raw/t/y.md"], effective_from: "2026-01-01", effective_to: null, conflict: "t/conflicts/k" },
  { id: "t/clauses/c@v1", title: "C", quote: "Standard shipping is free on orders over $75.", source: "raw/t/z.md", sources: ["raw/t/z.md"], effective_from: "2026-01-01", effective_to: null },
];
const draft = (citations: AnswerDraft["citations"], extra: Partial<AnswerDraft> = {}): AnswerDraft => ({
  answer: "Some answer.", citations, confidence: "high", escalate: false, escalate_reason: null, ...extra,
});

describe("grounding check", () => {
  it("accepts an exact fragment of a provided clause", () => {
    expect(checkGrounding(draft([{ clause_id: "t/clauses/c@v1", quote: "free on orders over $75" }]), ctx)).toEqual([]);
  });
  it("rejects a paraphrase, an unknown clause, a tiny fragment and a missing citation", () => {
    expect(checkGrounding(draft([{ clause_id: "t/clauses/c@v1", quote: "shipping is free over $75" }]), ctx)[0]).toMatch(/not verbatim/);
    expect(checkGrounding(draft([{ clause_id: "t/clauses/zzz@v1", quote: "anything at all here" }]), ctx)[0]).toMatch(/not in the provided/);
    expect(checkGrounding(draft([{ clause_id: "t/clauses/c@v1", quote: "$75" }]), ctx)[0]).toMatch(/too short/);
    expect(checkGrounding(draft([]), ctx)[0]).toMatch(/at least one/);
  });
  it("requires both sides of an open conflict", () => {
    expect(checkGrounding(draft([{ clause_id: "t/clauses/a@v1", quote: "within 10 business days of receipt" }]), ctx)[0]).toMatch(/disputed/);
    expect(checkGrounding(draft([
      { clause_id: "t/clauses/a@v1", quote: "within 10 business days of receipt" },
      { clause_id: "t/clauses/b@v1", quote: "issued within 5 days of us receiving" },
    ]), ctx)).toEqual([]);
  });
  it("always accepts an escalation", () => {
    expect(checkGrounding(draft([], { escalate: true, answer: null }), ctx)).toEqual([]);
  });
});

function fakeProvider(name: string, drafts: (req: ModelRequest, call: number) => AnswerDraft) {
  let calls = 0;
  const p: ModelProvider & { calls: () => number } = {
    name,
    calls: () => calls,
    async complete(req) {
      calls++;
      return { draft: drafts(req, calls), usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, batch: false };
    },
    async completeMany() { throw new Error("not used"); },
  };
  return p;
}
const good = (req: ModelRequest) => draft([{ clause_id: req.context[0]!.id, quote: req.context[0]!.quote }]);
const bad = () => draft([{ clause_id: "acme/clauses/return-window@v2", quote: "Returns are welcome any time at all." }]);

describe("responder", () => {
  beforeEach(() => clearDedupe());

  it("picks the clause version in force on the as-of date", async () => {
    const root = makeFixture();
    expect((await retrieve("acme", "returns window", "2026-03-01", root)).context.map((c) => c.id)).toEqual(["acme/clauses/return-window@v1"]);
    expect((await retrieve("acme", "returns window", "2026-11-22", root)).context.map((c) => c.id)).toEqual(["acme/clauses/return-window@v2"]);
    expect((await retrieve("acme", "returns window", "2025-01-01", root)).context).toEqual([]);
  });

  it("retries once after a failed grounding check, then succeeds", async () => {
    const p = fakeProvider("mock", (req, call) => (call === 1 ? bad() : good(req)));
    const a = await respond("acme", "returns window", "2026-11-22", { root: makeFixture(), provider: p });
    expect(p.calls()).toBe(2);
    expect(a.grounding).toMatchObject({ passed: true, attempts: 2 });
    expect(a.escalate).toBe(false);
    expect(a.policy_age_days).toBe(174);
  });

  it("escalates after the one retry also fails, and never calls a third time", async () => {
    const p = fakeProvider("mock", bad);
    const a = await respond("acme", "returns window", "2026-11-22", { root: makeFixture(), provider: p });
    expect(p.calls()).toBe(2);
    expect(a.escalate).toBe(true);
    expect(a.answer).toBeNull();
    expect(a.citations).toEqual([]);
  });

  it("shares one call between identical questions inside 30 seconds", async () => {
    const p = fakeProvider("mock", good);
    const root = makeFixture();
    await respond("acme", "Returns window?", "2026-11-22", { root, provider: p, now: 1000 });
    await respond("acme", "returns   window?", "2026-11-22", { root, provider: p, now: 20_000 });
    expect(p.calls()).toBe(1);
    await respond("acme", "returns window?", "2026-11-22", { root, provider: p, now: 40_000 });
    expect(p.calls()).toBe(2);
  });

  it("stops calling a live provider once the daily budget is spent", async () => {
    const root = makeFixture();
    await recordSpend(5, root);
    const p = fakeProvider("anthropic", good);
    const a = await respond("acme", "returns window", "2026-11-22", { root, provider: p });
    expect(p.calls()).toBe(0);
    expect(a.escalate).toBe(true);
    expect(a.escalate_reason).toBe(DAILY_BUDGET_REASON);
  });

  it("tells the person asking about the budget in plain words, and the operator which setting to change", async () => {
    expect(DAILY_BUDGET_REASON).toMatch(/daily budget/);
    expect(DAILY_BUDGET_REASON).not.toMatch(/CANON|[A-Z]+_[A-Z]+|\$/);
    const root = makeFixture();
    await recordSpend(5, root);
    await expect(assertBudget(root)).rejects.toThrow(/CANON_DAILY_BUDGET_USD/);
  });

  it("cites the newest drop for a clause unchanged across two drops, and carries both", async () => {
    // Both drops repeat the exchanges line word for word, so compile lists both files on one clause.
    const exchanges = "Exchanges are free for any item in its original packaging.";
    const root = makeFixture({
      "raw/acme/2026-01-01/policy.md": `# Acme policy\n\n## Returns\n\nReturns are accepted within **30 days** of delivery.\n\n## Exchanges\n\n${exchanges}\n`,
      "raw/acme/2026-06-01/policy.md": `# Acme policy\n\n## Returns\n\nReturns are accepted within 14 days of delivery.\n\n## Exchanges\n\n${exchanges}\n`,
      "wiki/acme/clauses/exchanges@v1.md": page(
        // Listed newest first on purpose: the order in frontmatter must not decide the citation.
        { id: "acme/clauses/exchanges@v1", type: "clause", title: "Exchanges", sources: ["raw/acme/2026-06-01/policy.md#exchanges", "raw/acme/2026-01-01/policy.md#exchanges"], policy: "acme/policies/returns", version: 1, effective_from: "2025-06-01", effective_to: null, supersedes: null },
        `> ${exchanges}\n\nFree exchanges.`,
      ),
    });
    const both = ["raw/acme/2026-01-01/policy.md", "raw/acme/2026-06-01/policy.md"];
    const sourceOn = async (asOf: string) => (await retrieve("acme", "exchanges packaging", asOf, root)).context.find((c) => c.id === "acme/clauses/exchanges@v1")!;
    expect(await sourceOn("2026-11-22")).toMatchObject({ source: both[1], sources: both });
    expect(await sourceOn("2026-03-01")).toMatchObject({ source: both[0], sources: both });
    // Before either drop arrived the clause was already in force: report the earliest copy we have.
    expect(await sourceOn("2025-09-01")).toMatchObject({ source: both[0], sources: both });

    const a = await respond("acme", "exchanges packaging", "2026-11-22", { root, provider: fakeProvider("mock", good) });
    expect(a.citations[0]).toMatchObject({ clause_id: "acme/clauses/exchanges@v1", source: both[1], sources: both });
  });

  it("picks the newest source on or before the as-of date, whatever order they are listed in", () => {
    const s = ["raw/t/2026-11-20/a.md#x", "raw/t/2026-01-15/a.md", "raw/t/2026-11-20/a.md#y"];
    expect(citeSources(s, "2026-11-22")).toEqual({ source: "raw/t/2026-11-20/a.md", sources: ["raw/t/2026-01-15/a.md", "raw/t/2026-11-20/a.md"] });
    expect(citeSources(s, "2026-11-19").source).toBe("raw/t/2026-01-15/a.md");
    expect(citeSources(s, "2026-11-20").source).toBe("raw/t/2026-11-20/a.md");
    expect(citeSources(s, "2025-01-01").source).toBe("raw/t/2026-01-15/a.md");
    expect(() => citeSources([], "2026-11-22")).toThrow();
  });

  describe("weak search pulls in the best-matching policy", () => {
    // Returns policy: the window plus a restocking clause no casual question will match word for word.
    // Shipping policy: one clause that shares the word "delivery" with casual returns questions.
    const restock = "A restocking charge applies to opened electronics.";
    const root = () => makeFixture({
      "raw/acme/2026-06-01/policy.md": `# Acme policy\n\n## Returns\n\nReturns are accepted within 14 days of delivery.\n\n## Restocking\n\n${restock}\n\n## Shipping\n\nDelivery usually takes 3 to 5 business days.\n`,
      "wiki/acme/policies/returns.md": page({ id: "acme/policies/returns", type: "policy", title: "Returns", sources: ["raw/acme/2026-01-01/policy.md", "raw/acme/2026-06-01/policy.md"], area: "returns", clauses: ["acme/clauses/return-window@v1", "acme/clauses/return-window@v2", "acme/clauses/restocking@v1"] }, "How to send things back, return them, and what it costs."),
      "wiki/acme/clauses/restocking@v1.md": page({ id: "acme/clauses/restocking@v1", type: "clause", title: "Restocking", sources: ["raw/acme/2026-06-01/policy.md#restocking"], policy: "acme/policies/returns", version: 1, effective_from: "2026-06-01", effective_to: null, supersedes: null }, `> ${restock}\n\nOpened electronics cost extra to take back.`),
      "wiki/acme/policies/shipping.md": page({ id: "acme/policies/shipping", type: "policy", title: "Shipping", sources: ["raw/acme/2026-06-01/policy.md"], area: "shipping", clauses: ["acme/clauses/delivery-time@v1"] }, "How long orders take to arrive."),
      "wiki/acme/clauses/delivery-time@v1.md": page({ id: "acme/clauses/delivery-time@v1", type: "clause", title: "Delivery time", sources: ["raw/acme/2026-06-01/policy.md#shipping"], policy: "acme/policies/shipping", version: 1, effective_from: "2026-06-01", effective_to: null, supersedes: null }, "> Delivery usually takes 3 to 5 business days.\n\nShipping speed."),
    });
    const weak = "My lamp came after delivery and I hate it, can I send it back?";

    it("counts the question's meaningful words the way the index does", () => {
      expect(questionTerms(weak)).toEqual(["lamp", "came", "after", "delivery", "hate", "send", "back"]);
    });

    it("adds the policy's unmatched clauses right after the top hit when the top hit is weak", async () => {
      const r = await retrieve("acme", weak, "2026-11-22", root());
      expect(r.topMatchShare).toBeLessThan(1 / 3);
      expect(r.expandedPolicy).toBe("acme/policies/returns");
      expect(r.context.map((c) => c.id)).toContain("acme/clauses/restocking@v1");
      expect(r.context.map((c) => c.id)).toContain("acme/clauses/return-window@v2");
      // Only clauses in force on the date: the 30-day version is gone by November.
      expect(r.context.map((c) => c.id)).not.toContain("acme/clauses/return-window@v1");
    });

    it("respects the as-of date when expanding", async () => {
      const ids = (await retrieve("acme", weak, "2026-03-01", root())).context.map((c) => c.id);
      expect(ids).toContain("acme/clauses/return-window@v1");
      expect(ids).not.toContain("acme/clauses/restocking@v1"); // not in force until June
    });

    it("keeps the top hit first and stays inside the clause cap", async () => {
      const full = await retrieve("acme", weak, "2026-11-22", root());
      const capped = await retrieve("acme", weak, "2026-11-22", root(), 2);
      expect(capped.context).toHaveLength(2);
      expect(capped.context[0]!.id).toBe(full.context[0]!.id);
    });

    it("leaves a strong search alone", async () => {
      const r = await retrieve("acme", "Are returns accepted within 14 days of delivery?", "2026-11-22", root());
      expect(r.topMatchShare).toBeGreaterThanOrEqual(1 / 3);
      expect(r.expandedPolicy).toBeNull();
      expect(r.context[0]!.id).toBe("acme/clauses/return-window@v2");
    });

    it("does nothing when no clause matches at all", async () => {
      const r = await retrieve("acme", "zebra quartz", "2026-11-22", root());
      expect(r).toMatchObject({ context: [], expandedPolicy: null, topMatchShare: 0 });
    });
  });

  it("refuses unknown tenants before doing anything", async () => {
    const p = fakeProvider("mock", good);
    await expect(respond("../acme", "q", "2026-11-22", { root: makeFixture(), provider: p })).rejects.toThrow(/Unknown tenant/);
    expect(p.calls()).toBe(0);
  });
});

describe("open conflicts on the answer", () => {
  beforeEach(() => clearDedupe());

  const conflictPage = (resolution: string, kind: string) =>
    page({ id: "acme/conflicts/window", type: "conflict", title: "Window: 14 days vs 20 days", sources: ["raw/acme/2026-06-01/policy.md"], between: ["acme/clauses/return-window@v2", "acme/clauses/return-window-faq@v1"], kind, resolution }, "[[acme/clauses/return-window@v2]] and [[acme/clauses/return-window-faq@v1]] disagree.");
  const root = (resolution: string, kind = "two-views") => makeFixture({
    "wiki/acme/conflicts/window.md": conflictPage(resolution, kind),
    "wiki/acme/clauses/return-window-faq@v1.md": page({ id: "acme/clauses/return-window-faq@v1", type: "clause", title: "Return window (FAQ)", sources: ["raw/acme/2026-06-01/policy.md"], policy: "acme/policies/returns", version: 1, effective_from: "2026-06-01", effective_to: null, supersedes: null }, "> Returns are accepted within 20 days of delivery.\n\nThe FAQ's window."),
  });
  const citeAll = (req: ModelRequest) => draft(req.context.map((c) => ({ clause_id: c.id, quote: c.quote })));
  const open = { id: "acme/conflicts/window", title: "Window: 14 days vs 20 days", kind: "two-views", between: ["acme/clauses/return-window@v2", "acme/clauses/return-window-faq@v1"] };

  it("carries each label, and no label changes the prompt or lets an answer cite one side only", async () => {
    const prompts = new Set<string>();
    for (const kind of CONFLICT_KINDS) {
      const { context, openConflicts, request } = await prepare("acme", "returns window", "2026-11-22", root("open", kind));
      expect(openConflicts.map((c) => c.kind)).toEqual([kind]);
      prompts.add(request.system + request.prompt);
      const oneSide = draft([{ clause_id: context[0]!.id, quote: context[0]!.quote }]);
      expect(checkGrounding(oneSide, context).join(), kind).toContain("is disputed");
    }
    expect(prompts.size).toBe(1);
  });

  it("reads a misspelled label as a contradiction, so the conflict is never dropped", async () => {
    const { openConflicts } = await prepare("acme", "returns window", "2026-11-22", root("open", "two views"));
    expect(openConflicts).toEqual([{ ...open, kind: "contradiction" }]);
  });

  it("lists the open conflict its cited clauses belong to", async () => {
    const a = await respond("acme", "returns window", "2026-11-22", { root: root("open"), provider: fakeProvider("mock", citeAll) });
    expect(a.escalate).toBe(false);
    expect(a.conflicts).toEqual([open]);
  });

  it("leaves out a resolved conflict", async () => {
    const a = await respond("acme", "returns window", "2026-11-22", { root: root("return-window@v2 stands"), provider: fakeProvider("mock", citeAll) });
    expect(a.citations.length).toBeGreaterThan(0);
    expect(a.conflicts).toEqual([]);
  });

  it("leaves out an open conflict no cited clause is part of", async () => {
    // In January only version 1 is in force, and the conflict is about version 2.
    const a = await respond("acme", "returns window", "2026-03-01", { root: root("open"), provider: fakeProvider("mock", citeAll) });
    expect(a.citations.map((c) => c.clause_id)).toEqual(["acme/clauses/return-window@v1"]);
    expect(a.conflicts).toEqual([]);
  });

  it("puts both sides in front of the model or neither, whatever the cap", async () => {
    const r = root("open");
    writeFileSync(path.join(r, "wiki/acme/clauses/labels@v1.md"), page({ id: "acme/clauses/labels@v1", type: "clause", title: "Labels", sources: ["raw/acme/2026-06-01/policy.md"], policy: "acme/policies/returns", version: 1, effective_from: "2026-06-01", effective_to: null, supersedes: null }, "> Print a returns label.\n\nLabels."));
    const ids = async (max: number) => (await retrieve("acme", "returns window accepted", "2026-11-22", r, max)).context.map((c) => c.id.split("/").at(-1));
    expect(await ids(3)).toEqual(["return-window-faq@v1", "return-window@v2", "labels@v1"]);
    expect(await ids(2)).toEqual(["return-window-faq@v1", "return-window@v2"]);
    expect(await ids(1), "no room for both, so the next hit gets the space").toEqual(["labels@v1"]);
  });

  it("is empty on an escalation, and never reaches the prompt", async () => {
    const r = root("open");
    const a = await respond("acme", "returns window", "2026-11-22", { root: r, provider: fakeProvider("mock", () => draft([], { answer: null, escalate: true, escalate_reason: "No." })) });
    expect(a.conflicts).toEqual([]);
    const { openConflicts, request } = await prepare("acme", "returns window", "2026-11-22", r);
    expect(openConflicts).toEqual([open]);
    expect(request.system + request.prompt).not.toContain(open.title);
  });
});

describe("stray closing braces in a model's reason", () => {
  beforeEach(() => clearDedupe());
  afterEach(() => vi.restoreAllMocks());
  const escalating = (reason: string) => fakeProvider("mock", () => draft([], { answer: null, escalate: true, escalate_reason: reason }));

  it("are trimmed, with one log line that leaves out the question and the reason", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const a = await respond("acme", "returns window", "2026-11-22", { root: makeFixture(), provider: escalating("Gift cards aren't covered.}") });
    expect(a.escalate_reason).toBe("Gift cards aren't covered.");
    expect(warn.mock.calls).toEqual([[`Trimmed "}" from the end of a model's escalation reason (acme, mock)`]]);
  });

  it("log nothing when there are none", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const a = await respond("acme", "returns window", "2026-11-22", { root: makeFixture(), provider: escalating("No clause covers {gift cards}") });
    expect(a.escalate_reason).toBe("No clause covers {gift cards}");
    expect(warn).not.toHaveBeenCalled();
  });

  it("are left alone in an answer and its quotes", async () => {
    const quote = "Returns are accepted within 14 days of delivery.}";
    const root = makeFixture({ "wiki/acme/clauses/return-window@v2.md": page({ id: "acme/clauses/return-window@v2", type: "clause", title: "Return window", sources: ["raw/acme/2026-06-01/policy.md"], policy: "acme/policies/returns", version: 2, effective_from: "2026-06-01", effective_to: null, supersedes: "acme/clauses/return-window@v1" }, `> ${quote}\n\nWindow.`) });
    const a = await respond("acme", "returns window", "2026-11-22", { root, provider: fakeProvider("mock", (req) => draft([{ clause_id: req.context[0]!.id, quote: req.context[0]!.quote }], { answer: "14 days.}" })) });
    expect([a.answer, a.citations[0]!.quote]).toEqual(["14 days.}", quote]);
  });
});
