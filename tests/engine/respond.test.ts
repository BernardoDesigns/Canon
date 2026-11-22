import { beforeEach, describe, expect, it } from "vitest";
import { recordSpend } from "../../engine/models/cost.ts";
import type { AnswerDraft, ModelProvider, ModelRequest } from "../../engine/models/types.ts";
import { checkGrounding, clearDedupe, respond } from "../../engine/respond.ts";
import { retrieve } from "../../engine/retrieve.ts";
import { makeFixture } from "./fixture.ts";

const ctx = [
  { id: "t/clauses/a@v1", title: "A", quote: "Refunds are processed within 10 business days of receipt.", source: "raw/t/x.md", effective_from: "2026-01-01", effective_to: null, conflict: "t/conflicts/k" },
  { id: "t/clauses/b@v1", title: "B", quote: "Refunds are issued within 5 days of us receiving your return.", source: "raw/t/y.md", effective_from: "2026-01-01", effective_to: null, conflict: "t/conflicts/k" },
  { id: "t/clauses/c@v1", title: "C", quote: "Standard shipping is free on orders over $75.", source: "raw/t/z.md", effective_from: "2026-01-01", effective_to: null },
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
    expect(a.escalate_reason).toMatch(/Daily budget reached/);
  });

  it("refuses unknown tenants before doing anything", async () => {
    const p = fakeProvider("mock", good);
    await expect(respond("../acme", "q", "2026-11-22", { root: makeFixture(), provider: p })).rejects.toThrow(/Unknown tenant/);
    expect(p.calls()).toBe(0);
  });
});
