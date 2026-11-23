/**
 * What one question may cost (plan 7.1): at most two model calls, counting the SDK's
 * own retries, inside a time limit, with every cost on the daily budget. The real
 * SDK runs here against a stubbed fetch. Nothing reaches the network.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoResponses } from "../../engine/demo.ts";
import { runEval } from "../../engine/eval-run.ts";
import { anthropicProvider } from "../../engine/models/anthropic.ts";
import { MAX_OUTPUT_TOKENS, REQUEST_TIMEOUT_MS } from "../../engine/models/config.ts";
import { costUsd, recordSpend, spentToday } from "../../engine/models/cost.ts";
import { ModelTimeoutError, type AnswerDraft, type ModelProvider, type ModelRequest } from "../../engine/models/types.ts";
import { clearDedupe, FailedAttemptError, prepare, respond, worstCaseUsage } from "../../engine/respond.ts";
import { makeFixture } from "./fixture.ts";

const ASK = ["acme", "returns window", "2026-11-22"] as const;
const QUOTE = { clause_id: "acme/clauses/return-window@v2", quote: "Returns are accepted within 14 days of delivery." };
const answering = (citations = [QUOTE]): AnswerDraft => ({ answer: "14 days.", citations, confidence: "high", escalate: false, escalate_reason: null });
const UNGROUNDED = answering([{ ...QUOTE, quote: "Returns are welcome any time at all." }]);
const USAGE = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

type Reply = (signal: AbortSignal | null | undefined) => Response | Promise<Response>;
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "retry-after-ms": "1", ...headers } });
const message = (text: string, stop_reason = "end_turn"): Reply => () =>
  json({ id: "m", type: "message", role: "assistant", model: "m", content: [{ type: "text", text }], stop_reason, stop_sequence: null, usage: USAGE });
const says = (d: AnswerDraft) => message(JSON.stringify(d));
const fails = (status: number, headers: Record<string, string> = {}): Reply => () => json({ type: "error", error: { type: "e", message: "e" } }, status, headers);
const drops: Reply = () => { throw new TypeError("fetch failed"); };
const aborted = () => Object.assign(new Error("aborted"), { name: "AbortError" });
const hangs: Reply = (signal) => new Promise((_, reject) => signal?.addEventListener("abort", () => reject(aborted())));
/** Starts replying, then stalls halfway through. */
const stalls: Reply = (signal) =>
  new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"id":')); signal?.addEventListener("abort", () => c.error(aborted())); } }), { headers: { "content-type": "application/json" } });

let sent: string[];
/** Replies in order, then repeats the last one, recording every HTTP request the SDK makes. */
function network(...replies: Reply[]) {
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    sent.push(`${init?.method?.toUpperCase() ?? "GET"} ${new URL(url instanceof Request ? url.url : url).pathname}`);
    return replies[Math.min(sent.length, replies.length) - 1]!(init?.signal);
  }));
}
const live = (root: string) => respond(...ASK, { root, provider: anthropicProvider });

beforeEach(() => { sent = []; clearDedupe(); vi.stubEnv("ANTHROPIC_API_KEY", "test"); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("one question makes at most two model calls, counting the SDK's own retries", () => {
  const errors: [string, Reply][] = [
    ["408", fails(408)], ["409", fails(409)], ["429", fails(429)], ["500", fails(500)], ["529 overloaded", fails(529)],
    ["an error that asks to be retried", fails(400, { "x-should-retry": "true" })], ["a dropped connection", drops],
  ];
  it.each(errors)("%s: one call, then an error", async (_, reply) => {
    network(reply);
    await expect(live(makeFixture())).rejects.toThrow();
    expect(sent).toEqual(["POST /v1/messages"]);
  });

  it.each(errors)("a failed check, then %s: two calls, never a third", async (_, reply) => {
    network(says(UNGROUNDED), reply);
    await expect(live(makeFixture())).rejects.toThrow();
    expect(sent).toHaveLength(2);
  });

  it("two failed checks: two calls, then a handoff", async () => {
    network(says(UNGROUNDED));
    expect((await live(makeFixture())).escalate).toBe(true);
    expect(sent).toHaveLength(2);
  });

  it("a good answer: one call", async () => {
    network(says(answering()));
    expect((await live(makeFixture())).answer).toBe("14 days.");
    expect(sent).toHaveLength(1);
  });

  it("a failed check, then an unreadable reply: two calls", async () => {
    network(says(UNGROUNDED), message("cut off", "max_tokens"));
    await expect(live(makeFixture())).rejects.toThrow(FailedAttemptError);
    expect(sent).toHaveLength(2);
  });
});

describe("a batch", () => {
  const request: ModelRequest = { system: "s", prompt: "p", context: [] };
  const batch = (processing_status: string) => () => json({ id: "b1", type: "message_batch", processing_status, results_url: "https://api.anthropic.com/v1/messages/batches/b1/results" });

  it("is never submitted twice by the SDK", async () => {
    network(fails(529));
    await expect(anthropicProvider.completeMany([request])).rejects.toThrow();
    expect(sent).toEqual(["POST /v1/messages/batches"]);
  });

  it("has its status check retried, so a blip doesn't lose a paid run", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const line = JSON.stringify({ custom_id: "q0", result: { type: "expired" } });
    const results: Reply = () => new Response(`${line}\n`, { headers: { "content-type": "application/binary" } });
    network(batch("in_progress"), fails(529), fails(529), batch("ended"), batch("ended"), results);
    const done = anthropicProvider.completeMany([request]);
    await vi.advanceTimersByTimeAsync(60_000);
    const [r] = await done;
    expect(r).toMatchObject({ draft: null, unreadable: "Batch request expired" });
    expect(sent.filter((s) => s.startsWith("POST"))).toEqual(["POST /v1/messages/batches"]);
    expect(sent.filter((s) => s === "GET /v1/messages/batches/b1").length).toBeGreaterThanOrEqual(3);
  });
});

describe("an unreadable reply", () => {
  it("is an error after its cost reaches the daily budget, and asking again makes a new attempt", async () => {
    const root = makeFixture();
    network(message('{"answer":"cut', "max_tokens"), says(answering()));
    await expect(live(root)).rejects.toThrow(/couldn't be read.*max_tokens/);
    expect(await spentToday(root)).toBeCloseTo(costUsd(USAGE), 6);
    expect((await live(root)).answer).toBe("14 days.");
    expect(sent).toHaveLength(2);
  });
});

describe("a call that takes too long", () => {
  it("has a 60-second limit", () => expect(REQUEST_TIMEOUT_MS).toBe(60_000));

  it.each([["never replies", hangs], ["starts replying and stalls", stalls]] as [string, Reply][])("%s: given up at the limit, once, charged the worst case, and not cached", async (_, reply) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const root = makeFixture();
    network(reply, says(answering()));
    let outcome = "waiting";
    const first = live(root).then(() => (outcome = "answered"), (e: Error) => (outcome = e.message));
    while (!sent.length) await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(outcome).toBe("waiting");
    await vi.advanceTimersByTimeAsync(1);
    await first;
    expect(outcome).toBe("The model didn't reply within 60 seconds.");
    expect(sent).toHaveLength(1);
    vi.useRealTimers();
    const { request } = await prepare(...ASK, root);
    expect(await spentToday(root)).toBeCloseTo(costUsd(worstCaseUsage(request)), 6);
    expect((await live(root)).answer).toBe("14 days.");
  });

  it("is charged a full-length answer and more than any recorded answer's call really cost", async () => {
    const responses = JSON.parse(readFileSync(new URL("../../demo/responses.json", import.meta.url), "utf8")) as DemoResponses;
    let compared = 0;
    for (const { tenant, answer } of responses.entries.filter((e) => e.answer.grounding.attempts === 1)) {
      const { request } = await prepare(tenant, answer.question, answer.as_of);
      const worst = worstCaseUsage(request);
      expect(worst.output_tokens).toBe(MAX_OUTPUT_TOKENS);
      expect(costUsd(worst), answer.question).toBeGreaterThanOrEqual(answer.usage.cost_usd);
      compared++;
    }
    expect(compared).toBeGreaterThan(20);
  });

  it("counts toward the budget that stops the next call", async () => {
    const root = makeFixture();
    await recordSpend(1.999, root);
    const p: ModelProvider = { name: "anthropic", async complete() { throw new ModelTimeoutError(REQUEST_TIMEOUT_MS); }, async completeMany() { return []; } };
    await expect(respond(...ASK, { root, provider: p })).rejects.toThrow(FailedAttemptError);
    const next = await respond(...ASK, { root, provider: p });
    expect([next.escalate, next.grounding.attempts]).toEqual([true, 0]);
  });
});

it("a slow failure doesn't drop a newer attempt at the same question from the cache", async () => {
  const root = makeFixture();
  let fail!: (e: Error) => void;
  let calls = 0;
  const p: ModelProvider = {
    name: "mock",
    complete: () => (++calls === 1 ? new Promise((_, reject) => (fail = reject)) : Promise.resolve({ draft: answering(), usage: USAGE, batch: false })),
    async completeMany() { return []; },
  };
  const slow = respond(...ASK, { root, provider: p, now: 0 });
  await vi.waitFor(() => expect(calls).toBe(1));
  await respond(...ASK, { root, provider: p, now: 31_000 });
  fail(new Error("late"));
  await expect(slow).rejects.toThrow("late");
  await respond(...ASK, { root, provider: p, now: 32_000 });
  expect(calls).toBe(2);
});

describe("evals", () => {
  const root = () => makeFixture({
    "evals/acme/questions.yaml": `tenant: acme\ndefault_as_of: 2026-11-22\nquestions:\n  - {id: a, question: returns window, expect: {outcome: answer}}\n  - {id: b, question: gift cards, expect: {outcome: escalate}}\n  - {id: c, question: returns window please, expect: {outcome: answer}}\n`,
  });
  const result = (r: ModelRequest) => (r.prompt.includes("gift cards") ? { draft: null, unreadable: "Unreadable.", usage: USAGE, batch: true } : { draft: answering(), usage: USAGE, batch: true });
  const provider = (name: string, gift: "unreadable" | "timeout" = "unreadable"): ModelProvider => ({
    name,
    async complete(r) {
      if (gift === "timeout" && r.prompt.includes("gift cards")) throw new ModelTimeoutError(REQUEST_TIMEOUT_MS);
      return { ...result(r), batch: false };
    },
    async completeMany(rs) { return rs.map(result); },
  });

  it.each([["one at a time", false, "unreadable"], ["one at a time, timed out", false, "timeout"], ["as a batch", true, "unreadable"]] as const)("%s: a reply that never came fails its own question, even one that hoped for a handoff", async (_, batch, gift) => {
    const dir = root();
    const { run } = await runEval("acme", provider("anthropic", gift), { batch, root: dir, write: false });
    expect(run.results.map((r) => [r.id, r.pass])).toEqual([["a", true], ["b", false], ["c", true]]);
    expect(run.results[1]!.failures[0]).toMatch(/^no answer: /);
    expect(run.results[1]!.answer.usage.cost_usd).toBeGreaterThan(0);
    expect(await spentToday(dir)).toBeGreaterThanOrEqual(run.summary.cost_usd - 1e-6);
  });
});
