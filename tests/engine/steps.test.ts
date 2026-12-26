/** What someone watching a question is told (docs/specs/live-demo.md): only what this run really did, when it did it. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BudgetExceededError } from "../../engine/models/cost.ts";
import { ModelCallError, type AnswerDraft, type ModelProvider, type ModelRequest } from "../../engine/models/types.ts";
import { clearDedupe, NO_RULE_REASON, prepare, respond, type Step } from "../../engine/respond.ts";
import { retrieve } from "../../engine/retrieve.ts";
import { makeFixture } from "./fixture.ts";

const ASK = ["acme", "returns window", "2026-11-22"] as const;
const USAGE = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const QUOTE = { clause_id: "acme/clauses/return-window@v2", quote: "Returns are accepted within 14 days of delivery." };
const draft = (citations = [QUOTE]): AnswerDraft => ({ answer: "14 days.", citations, confidence: "high", escalate: false, escalate_reason: null });
const model = (...replies: (AnswerDraft | Error)[]) => {
  const complete = vi.fn(async (_r: ModelRequest) => {
    const next = replies.length > 1 ? replies.shift()! : replies[0]!;
    if (next instanceof Error) throw next;
    return { draft: next, usage: USAGE, batch: false };
  });
  return { name: "mock", complete, async completeMany() { return []; } } satisfies ModelProvider;
};
const watch = async (provider: ModelProvider, question: string = ASK[1]) => {
  const steps: Step[] = [];
  const answer = await respond(ASK[0], question, ASK[2], { root: makeFixture(), provider, onStep: (s) => steps.push(s) });
  return { steps, answer };
};
const names = (steps: Step[]) => steps.map((s) => ("failed" in s ? `${s.step} again: ${s.failed}` : s.step));

beforeEach(clearDedupe);

describe("the steps of a question", () => {
  it("every step comes from the run it describes", async () => {
    const root = makeFixture();
    const { considered } = await retrieve(...ASK, root);
    const { context } = await prepare(...ASK, root);
    const { steps, answer } = await watch(model(draft()));
    expect(names(steps)).toEqual(["search", "pick", "write", "check"]);
    expect(steps[0]).toEqual({ step: "search", rules: considered });
    expect(steps[1]).toEqual({ step: "pick", rules: context.map(({ id, title, quote }) => ({ id, title, quote })) });
    expect(answer.context_ids).toEqual(context.map((c) => c.id));
  });

  it("each is told before the work it names: the rules before the model is asked, the check after it replied", async () => {
    const steps: Step[] = [];
    let atCall: string[] = [];
    const p = model(draft());
    p.complete.mockImplementationOnce(async () => {
      atCall = names(steps);
      return { draft: draft(), usage: USAGE, batch: false };
    });
    await respond(...ASK, { root: makeFixture(), provider: p, onStep: (s) => steps.push(s) });
    expect(atCall).toEqual(["search", "pick", "write"]);
  });

  it.each([
    ["a quote that isn't in the rule", [{ ...QUOTE, quote: "Returns are welcome any time at all." }], "quote"],
    ["a quote that is in the rule but too short", [{ ...QUOTE, quote: "14 days" }], "other"],
    ["no quote at all", [], "other"],
  ])("%s: says why it is written again", async (_, citations, failed) => {
    const { steps } = await watch(model(draft(citations), draft()));
    expect(names(steps)).toEqual(["search", "pick", "write", "check", `write again: ${failed}`, "check"]);
  });

  it("a call the API refused for now isn't a new step", async () => {
    const { steps } = await watch(model(new ModelCallError("temporary", "Busy.", { retryAfterMs: 0 }), draft()));
    expect(names(steps)).toEqual(["search", "pick", "write", "check"]);
  });

  it("money that runs out before any reply came isn't handed to a person, when asked to say so", async () => {
    const provider = { ...model(new ModelCallError("temporary", "Busy.", { retryAfterMs: 0 })), name: "anthropic" as const };
    let left = 1;
    const ledger = { reserve: async () => { if (!left--) throw new BudgetExceededError(2, 2); return async () => {}; } };
    await expect(respond(...ASK, { root: makeFixture(), provider, ledger, throwWhenSpent: true })).rejects.toThrow(BudgetExceededError);
    expect(provider.complete).toHaveBeenCalledOnce();
  });

  it("no matching rule: no rules, no call to the model, and a handoff that says so", async () => {
    const p = model(draft());
    const { steps, answer } = await watch(p, "zzz qqq");
    expect([names(steps), steps[1]]).toEqual([["search", "pick"], { step: "pick", rules: [] }]);
    expect(p.complete).not.toHaveBeenCalled();
    expect(answer).toMatchObject({ escalate: true, escalate_reason: NO_RULE_REASON, citations: [], grounding: { passed: true, attempts: 0 }, usage: { cost_usd: 0 } });
  });

  it("someone who asks the same thing meanwhile sees the same run, from its start", async () => {
    let reply!: () => void;
    const p = model(draft());
    p.complete.mockImplementationOnce(() => new Promise((r) => (reply = () => r({ draft: draft(), usage: USAGE, batch: false }))));
    const root = makeFixture();
    const seen: [Step[], Step[]] = [[], []];
    const first = respond(...ASK, { root, provider: p, onStep: (s) => seen[0].push(s) });
    await vi.waitFor(() => expect(reply).toBeDefined());
    const second = respond(...ASK, { root, provider: p, onStep: (s) => seen[1].push(s) });
    expect(names(seen[1])).toEqual(["search", "pick", "write"]);
    reply();
    expect(await second).toBe(await first);
    expect(seen[1]).toEqual(seen[0]);
    expect(p.complete).toHaveBeenCalledOnce();
  });
});
