/**
 * What one question may cost (plan 7.1): at most two model calls, counting the SDK's
 * own retries, inside a time limit, with every cost on the daily budget. The rule:
 * never retry anything that bills, retry freely what only reads. The real SDK runs
 * here against a stubbed fetch. Nothing reaches the network.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoResponses } from "../../engine/demo.ts";
import { runEval } from "../../engine/eval-run.ts";
import { anthropicProvider } from "../../engine/models/anthropic.ts";
import { MAX_OUTPUT_TOKENS, REQUEST_TIMEOUT_MS } from "../../engine/models/config.ts";
import { costUsd, recordSpend, spentToday } from "../../engine/models/cost.ts";
import { ModelCallError, type AnswerDraft, type ModelProvider, type ModelRequest } from "../../engine/models/types.ts";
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

/** Starts replying, then the connection breaks. */
const breaks: Reply = () =>
  new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"id":')); setTimeout(() => c.error(new TypeError("terminated")), 1); } }), { headers: { "content-type": "application/json" } });
const garbled: Reply = () => new Response('{"id":', { headers: { "content-type": "application/json" } });

let sent: string[];
let bodies: string[];
/** Replies in order, then repeats the last one, recording every HTTP request the SDK makes. */
function network(...replies: Reply[]) {
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    sent.push(`${init?.method?.toUpperCase() ?? "GET"} ${new URL(url instanceof Request ? url.url : url).pathname}`);
    bodies.push(String(init?.body ?? ""));
    return replies[Math.min(sent.length, replies.length) - 1]!(init?.signal);
  }));
}
const live = (root: string) => respond(...ASK, { root, provider: anthropicProvider });

beforeEach(() => { sent = []; bodies = []; clearDedupe(); vi.stubEnv("ANTHROPIC_API_KEY", "test"); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

/** Lets pending work finish under fake timers without any time passing. */
async function idle() {
  for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r));
}
/** True until 15 real seconds pass, inside the 20 a test may take. Real files are read here, so counting fake steps gives up early on a slow machine. */
function patience() {
  const start = performance.now(); // never faked in this file
  return () => performance.now() - start < 15_000;
}
async function firstRequest() {
  for (const waiting = patience(); !sent.length && waiting(); ) await idle();
  await idle();
  expect(sent).toHaveLength(1);
}

/** Runs a promise to its end under fake timers. */
async function settle<T>(p: Promise<T>): Promise<T | Error> {
  let out: T | Error | undefined;
  let done = false;
  const end = p.then((v) => { out = v; done = true; }, (e: Error) => { out = e; done = true; });
  for (const waiting = patience(); !done && waiting(); ) await vi.advanceTimersByTimeAsync(5_000);
  if (!done) throw new Error("never settled");
  await end;
  return out!;
}

describe("one question makes at most two model calls, counting the SDK's own retries", () => {
  const temporary: [string, Reply][] = [["429", fails(429)], ["500", fails(500)], ["503", fails(503)], ["529 overloaded", fails(529)]];
  const refused: [string, Reply][] = [["400 that asks to be retried", fails(400, { "x-should-retry": "true" })], ["401", fails(401)], ["408", fails(408)], ["409", fails(409)]];
  const lost: [string, Reply][] = [["a dropped connection", drops], ["a reply that breaks off", breaks], ["a garbled reply", garbled], ["504", fails(504)]];

  it.each(temporary)("%s: retried once, then only an error for this question, and nothing is charged", async (_, reply) => {
    const root = makeFixture();
    network(reply);
    await expect(live(root)).rejects.toThrow(FailedAttemptError);
    expect(sent).toEqual(["POST /v1/messages", "POST /v1/messages"]);
    expect(bodies[1]).toBe(bodies[0]);
    expect(await spentToday(root)).toBe(0);
  });

  it.each(temporary)("%s, then an answer: two calls and the answer", async (_, reply) => {
    network(reply, says(answering()));
    const a = await live(makeFixture());
    expect([a.answer, a.grounding.attempts, sent.length]).toEqual(["14 days.", 2, 2]);
  });

  it.each(temporary)("%s, then a failed check: two calls, then a handoff, never a third", async (_, reply) => {
    network(reply, says(UNGROUNDED));
    expect((await live(makeFixture())).escalate).toBe(true);
    expect(sent).toHaveLength(2);
  });

  it.each(refused)("%s: one call, then an error, and nothing is charged", async (_, reply) => {
    const root = makeFixture();
    network(reply);
    await expect(live(root)).rejects.toThrow();
    expect(sent).toHaveLength(1);
    expect(await spentToday(root)).toBe(0);
  });

  it.each(lost)("%s: one call, never retried, charged the worst case, and not cached", async (_, reply) => {
    const root = makeFixture();
    network(reply, says(answering()));
    await expect(live(root)).rejects.toThrow(/connection to the model dropped/);
    expect(sent).toHaveLength(1);
    const { request } = await prepare(...ASK, root);
    expect(await spentToday(root)).toBeCloseTo(costUsd(worstCaseUsage(request, ASK[1])), 6);
    expect((await live(root)).answer).toBe("14 days.");
  });

  it.each([...temporary, ...refused, ...lost])("a failed check, then %s: two calls, never a third", async (_, reply) => {
    const root = makeFixture();
    network(says(UNGROUNDED), reply);
    await expect(live(root)).rejects.toThrow();
    expect(sent).toHaveLength(2);
    expect(await spentToday(root)).toBeGreaterThanOrEqual(costUsd(USAGE));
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

  it("a missing key charges nothing", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const root = makeFixture();
    network(says(answering()));
    await expect(live(root)).rejects.toThrow();
    expect([sent.length, await spentToday(root)]).toEqual([0, 0]);
  });
});

describe("the wait before a retry", () => {
  const NOW = Date.parse("2026-11-22T12:00:00Z");
  const cases: [string, Record<string, string>, number][] = [
    ["none asked for", {}, 1_000], ["3 seconds", { "retry-after": "3" }, 3_000], ["0 seconds", { "retry-after": "0" }, 0],
    ["a minute, capped", { "retry-after": "60" }, 5_000], ["200 milliseconds", { "retry-after-ms": "200" }, 200],
    ["a date", { "retry-after": new Date(NOW + 2_000).toUTCString() }, 2_000], ["nonsense", { "retry-after": "soon" }, 1_000],
  ];
  it.each(cases)("%s", async (_, headers, wait) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: NOW });
    const plain: Reply = () => new Response(JSON.stringify({ type: "error", error: { type: "e", message: "e" } }), { status: 529, headers: { "content-type": "application/json", ...headers } });
    network(plain, says(answering()));
    const asked = live(makeFixture());
    await firstRequest();
    if (wait) {
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(sent).toHaveLength(1);
    }
    await vi.advanceTimersByTimeAsync(wait ? 1 : 0);
    await idle();
    expect(sent).toHaveLength(2);
    expect((await asked).answer).toBe("14 days.");
  });
});

describe("a batch", () => {
  const request: ModelRequest = { system: "s", prompt: "p", context: [] };
  const status = (processing_status: string): Reply => () => json({ id: "b1", type: "message_batch", processing_status, results_url: "https://api.anthropic.com/v1/messages/batches/b1/results" });
  const line = (i: number) => `${JSON.stringify({ custom_id: `q${i}`, result: { type: "expired" } })}\n`;
  const results = (...lines: string[]): Reply => () => new Response(lines.join(""), { headers: { "content-type": "application/binary" } });
  const breaksOff: Reply = () =>
    new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(line(0))); setTimeout(() => c.error(new TypeError("terminated")), 1); } }), { headers: { "content-type": "application/binary" } });

  /** One reply queue per endpoint; each repeats its last reply. */
  function batchNetwork(q: { create?: Reply[]; status?: Reply[]; results?: Reply[] }) {
    const queues = { create: q.create ?? [status("in_progress")], status: q.status ?? [status("ended")], results: q.results ?? [results(line(0), line(1))] };
    const used = { create: 0, status: 0, results: 0 };
    // The start of a UTC day, so a run that waits hours never reaches midnight, where the day's spend starts over.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: Date.parse("2026-11-22T00:00:00Z") });
    vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const path = new URL(url instanceof Request ? url.url : url).pathname;
      const key = init?.method?.toUpperCase() === "POST" ? "create" : path.endsWith("/results") ? "results" : "status";
      sent.push(key);
      return queues[key][Math.min(used[key]++, queues[key].length - 1)]!(init?.signal);
    }));
    return used;
  }
  const submit = () => settle(anthropicProvider.completeMany([request, request]));

  it.each([["overloaded", fails(529)], ["a dropped connection", drops]] as [string, Reply][])("is never submitted twice (%s)", async (_, reply) => {
    const used = batchNetwork({ create: [reply] });
    expect(await submit()).toBeInstanceOf(Error);
    expect(used).toEqual({ create: 1, status: 0, results: 0 });
  });

  it.each([
    ["its status check fails", { status: [fails(529), fails(529), status("ended")] }],
    ["its download is refused", { results: [fails(529), fails(529), results(line(0), line(1))] }],
    ["its download is refused five times", { results: [...Array(5).fill(fails(529)), results(line(0), line(1))] }],
    ["the status check inside the download fails", { status: [status("ended"), drops, drops, status("ended")] }],
    ["its download breaks off", { results: [breaksOff, results(line(0), line(1))] }],
    ["its download ends early", { results: [results(line(0)), results(line(0), line(1))] }],
  ] as [string, Parameters<typeof batchNetwork>[0]][])("is read again when %s, and submitted once", async (_, q) => {
    const used = batchNetwork(q);
    expect(await submit()).toMatchObject([{ draft: null, unreadable: "Batch request expired" }, { draft: null }]);
    expect(used.create).toBe(1);
  });

  describe("in an eval run, when its results never come", () => {
    // The fake clock runs on while files are really read and written, so on a slow machine it can pass midnight. Every day it may reach counts.
    const spentOnAnyDay = async (dir: string) => (await Promise.all(["2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25"].map((day) => spentToday(dir, day)))).reduce((n, usd) => n + usd, 0);
    const root = () => makeFixture({ "evals/acme/questions.yaml": "tenant: acme\ndefault_as_of: 2026-11-22\nquestions:\n  - {id: a, question: returns window, expect: {outcome: answer}}\n  - {id: b, question: returns of gift cards, expect: {outcome: escalate}}\n" });
    async function worst(dir: string) {
      let n = 0;
      for (const q of ["returns window", "returns of gift cards"]) n += costUsd(worstCaseUsage((await prepare("acme", q, "2026-11-22", dir)).request), true);
      return n;
    }
    it.each([
      ["the status check keeps failing", { status: [fails(500)] }, /Batch b1 was submitted/],
      ["it runs past two hours", { status: [status("in_progress")] }, /Batch b1 .* 2 hours/],
      ["the download keeps breaking off", { results: [breaksOff] }, /Batch b1 /],
      ["the results are incomplete", { results: [results(line(0))] }, /Batch b1 .* no result for request 1/],
      ["the connection drops while submitting", { create: [drops] }, /connection/],
    ] as [string, Parameters<typeof batchNetwork>[0], RegExp][])("%s: charges the worst case at the batch price, and stops", async (_, q, error) => {
      const dir = root();
      const expected = await worst(dir);
      batchNetwork(q);
      const out = await settle(runEval("acme", anthropicProvider, { batch: true, root: dir, write: false }));
      expect((out as Error).message).toMatch(error);
      expect(await spentOnAnyDay(dir)).toBeCloseTo(expected, 5);
      expect(sent.filter((x) => x === "create")).toHaveLength(1);
    });
    it.each([["refused", fails(400)], ["overloaded", fails(529)]] as [string, Reply][])("a submission that is %s charges nothing", async (_, reply) => {
      const dir = root();
      batchNetwork({ create: [reply] });
      expect(await settle(runEval("acme", anthropicProvider, { batch: true, root: dir, write: false }))).toBeInstanceOf(Error);
      expect(await spentOnAnyDay(dir)).toBe(0);
    });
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
    await firstRequest();
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(outcome).toBe("waiting");
    await vi.advanceTimersByTimeAsync(1);
    await first;
    expect(outcome).toBe("The model didn't reply within 60 seconds.");
    expect(sent).toHaveLength(1);
    vi.useRealTimers();
    const { request } = await prepare(...ASK, root);
    expect(await spentToday(root)).toBeCloseTo(costUsd(worstCaseUsage(request, ASK[1])), 6);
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
      const { input_tokens, cache_read_input_tokens, cache_creation_input_tokens } = answer.usage;
      expect(worst.cache_creation_input_tokens, answer.question).toBeGreaterThan(1.1 * (input_tokens + cache_read_input_tokens + cache_creation_input_tokens));
      compared++;
    }
    expect(compared).toBeGreaterThan(20);
  });

  it("counts toward the budget that stops the next call", async () => {
    const root = makeFixture();
    await recordSpend(1.999, root);
    const p: ModelProvider = { name: "anthropic", async complete() { throw new ModelCallError("lost", "Timed out."); }, async completeMany() { return []; } };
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
    "evals/acme/questions.yaml": `tenant: acme\ndefault_as_of: 2026-11-22\nquestions:\n  - {id: a, question: returns window, expect: {outcome: answer}}\n  - {id: b, question: returns of gift cards, expect: {outcome: escalate}}\n  - {id: c, question: returns window please, expect: {outcome: answer}}\n`,
  });
  const result = (r: ModelRequest) => (r.prompt.includes("gift cards") ? { draft: null, unreadable: "Unreadable.", usage: USAGE, batch: true } : { draft: answering(), usage: USAGE, batch: true });
  const provider = (name: string, gift: "unreadable" | "lost" | "temporary" = "unreadable"): ModelProvider => ({
    name,
    async complete(r) {
      if (gift !== "unreadable" && r.prompt.includes("gift cards")) throw new ModelCallError(gift, "No reply.", { retryAfterMs: 0 });
      return { ...result(r), batch: false };
    },
    async completeMany(rs) { return rs.map(result); },
  });

  it.each([["one at a time", false, "unreadable"], ["one at a time, lost", false, "lost"], ["one at a time, overloaded twice", false, "temporary"], ["as a batch", true, "unreadable"]] as const)("%s: a reply that never came fails its own question, even one that hoped for a handoff", async (_, batch, gift) => {
    const dir = root();
    const { run } = await runEval("acme", provider("anthropic", gift), { batch, root: dir, write: false });
    expect(run.results.map((r) => [r.id, r.pass])).toEqual([["a", true], ["b", false], ["c", true]]);
    expect(run.results[1]!.failures[0]).toMatch(/^no answer: /);
    if (gift !== "temporary") expect(run.results[1]!.answer.usage.cost_usd).toBeGreaterThan(0);
    expect(await spentToday(dir)).toBeGreaterThanOrEqual(run.summary.cost_usd - 1e-6);
  });

  it("a question the daily budget stops fails, even one that hoped for a handoff", async () => {
    const dir = root();
    await recordSpend(1.999, dir);
    const { run } = await runEval("acme", provider("anthropic"), { root: dir, write: false });
    expect(run.results.map((r) => r.pass)).toEqual([true, false, false]);
    expect(run.results[1]!.failures).toEqual(["no answer: the daily budget ran out"]);
  });
});
