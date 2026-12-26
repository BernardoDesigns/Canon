/**
 * The public demo's shared counts (docs/specs/live-demo.md): never more than $2 a day
 * for everyone, and 10 live questions a visitor. The store is a stand-in behind `fetch`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoLedger, redisCounts, visitorAddress, visitorQuestions } from "../../auth/counts.ts";
import { MAX_CONTEXT_TOKENS } from "../../engine/models/config.ts";
import { BudgetExceededError, costUsd } from "../../engine/models/cost.ts";
import { ModelCallError, type ModelProvider } from "../../engine/models/types.ts";
import { clearDedupe, FailedAttemptError, prepare, respond, worstCaseUsage } from "../../engine/respond.ts";
import { makeFixture } from "../engine/fixture.ts";
import { fakeRedis, STORE_TOKEN, STORE_URL } from "../fixtures/fake-redis.ts";

const NOON = Date.parse("2026-12-26T12:00:00Z");
const SPENT = "spent:2026-12-26";
let redis: ReturnType<typeof fakeRedis>;
let clock: number;
const counts = () => redisCounts(STORE_URL, STORE_TOKEN);
const ledger = () => demoLedger(counts(), () => clock);
const spent = () => (redis.data.get(SPENT)?.n ?? 0) / 1e6;

beforeEach(() => {
  redis = fakeRedis(NOON);
  clock = NOON;
  clearDedupe();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the day's money", () => {
  it("refuses a question the day's money can't cover, with many asked at once", async () => {
    const tries = await Promise.allSettled(Array.from({ length: 100 }, () => ledger().reserve(0.06)));
    const refused = tries.filter((t) => t.status === "rejected");
    expect(refused.every((t) => t.reason instanceof BudgetExceededError)).toBe(true);
    const sent = 100 - refused.length;
    expect(sent).toBeGreaterThan(0);
    expect(sent * 0.06).toBeLessThanOrEqual(2);
    // What was refused is given back, so only the questions that were sent count.
    expect(spent()).toBeCloseTo(sent * 0.06, 6);
  });

  it("goes up to $2 exactly, and says beforehand whether more fits", async () => {
    await ledger().reserve(1.5);
    expect([await ledger().covers(0.5), await ledger().covers(0.500001)]).toEqual([true, false]);
    await ledger().reserve(0.5);
    await expect(ledger().reserve(0.000001)).rejects.toThrow(BudgetExceededError);
    expect(spent()).toBe(2);
  });

  it("replaces what was set aside with what the call cost", async () => {
    const settle = await ledger().reserve(0.06);
    expect(spent()).toBe(0.06);
    await settle(0.0034);
    expect(spent()).toBe(0.0034);
  });

  it("can be lowered by CANON_DAILY_BUDGET_USD, never raised", async () => {
    vi.stubEnv("CANON_DAILY_BUDGET_USD", "50");
    await expect(ledger().reserve(2.01)).rejects.toThrow(BudgetExceededError);
    vi.stubEnv("CANON_DAILY_BUDGET_USD", "1");
    await expect(ledger().reserve(1.01)).rejects.toThrow(BudgetExceededError);
    vi.stubEnv("CANON_DAILY_BUDGET_USD", "0");
    await expect(ledger().reserve(0.01)).rejects.toThrow(BudgetExceededError);
  });

  it("starts again at midnight UTC, and settles a question from before midnight on its own day", async () => {
    clock = redis.now = Date.parse("2026-12-26T23:59:59Z");
    const settle = await ledger().reserve(2);
    clock = redis.now = Date.parse("2026-12-27T00:00:05Z");
    await ledger().reserve(1);
    await settle(0.01);
    expect(redis.data.get("spent:2026-12-27")!.n).toBe(1_000_000);
    expect(spent()).toBe(0.01);
  });

  it("deletes its count 26 hours after the day began", async () => {
    await ledger().reserve(1);
    expect(redis.data.get(SPENT)!.until).toBe(Date.parse("2026-12-27T02:00:00Z"));
  });
});

describe("a store that can't be used", () => {
  it.each(["no reply", "error", "refuses", "nonsense"] as const)("%s: no money is set aside, no question is let through, and nothing is sent twice", async (down) => {
    redis.down = down;
    await expect(ledger().reserve(0.01)).rejects.toThrow();
    await expect(ledger().covers(0.01)).rejects.toThrow();
    await expect(visitorQuestions(counts(), "s").take("1.2.3.4")).rejects.toThrow();
    expect(redis.requests).toHaveLength(3);
  });

  it.each(["no count", "too low"] as const)("%s in reply to adding: nothing is let through", async (down) => {
    redis.down = down;
    await expect(ledger().reserve(0.01)).rejects.toThrow("The store didn't return the new count.");
    await expect(visitorQuestions(counts(), "s").take("1.2.3.4")).rejects.toThrow("The store didn't return the new count.");
  });

  it("gone between a refusal and giving back: still says the limit is reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await ledger().reserve(1.98);
    redis.down = "after the next one";
    await expect(ledger().reserve(0.06)).rejects.toThrow(BudgetExceededError);
    redis.down = null;
    for (let i = 0; i < 10; i++) await visitorQuestions(counts(), "s").take("1.2.3.4");
    redis.down = "after the next one";
    expect(await visitorQuestions(counts(), "s").take("1.2.3.4")).toBeNull();
  });

  it("gone after the answer: the answer stands, and the higher price stays counted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const settle = await ledger().reserve(0.06);
    redis.down = "error";
    await settle(0.001);
    expect(spent()).toBe(0.06);
    expect(log).toHaveBeenCalledOnce();
  });

  it("is asked over its own address, with the token in a header and never in the address", async () => {
    await ledger().reserve(0.01);
    expect(redis.requests[0]).toMatchObject({ url: `${STORE_URL}/pipeline`, authorization: `Bearer ${STORE_TOKEN}` });
  });
});

describe("a question, paid from the shared count", () => {
  const ASK = ["acme", "returns window", "2026-11-22"] as const;
  const QUOTE = { clause_id: "acme/clauses/return-window@v2", quote: "Returns are accepted within 14 days of delivery." };
  const USAGE = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  const reply = (quote = QUOTE.quote) => ({ draft: { answer: "14 days.", citations: [{ ...QUOTE, quote }], confidence: "high" as const, escalate: false, escalate_reason: null }, usage: USAGE, batch: false });
  const provider = (complete: ModelProvider["complete"]): ModelProvider => ({ name: "anthropic", complete, async completeMany() { return []; } });
  const ask = (complete: ModelProvider["complete"]) => respond(...ASK, { root: makeFixture(), ledger: ledger(), provider: provider(complete) });

  it("sets the most it could cost aside before it is sent, then counts what it cost", async () => {
    const root = makeFixture();
    const { request } = await prepare(...ASK, root);
    let during = 0;
    await respond(...ASK, { root, ledger: ledger(), provider: provider(async () => { during = spent(); return reply(); }) });
    expect(during).toBeCloseTo(costUsd(worstCaseUsage(request, ASK[1])), 5);
    expect(spent()).toBeCloseTo(costUsd(USAGE), 6);
  });

  it("pays for both calls when the first answer fails its check", async () => {
    let calls = 0;
    await ask(async () => reply(++calls === 1 ? "Returns are welcome any time at all." : undefined));
    expect(calls).toBe(2);
    expect(spent()).toBeCloseTo(2 * costUsd(USAGE), 6);
  });

  it("gives the money back when the model refused, and keeps the highest price when the call was lost", async () => {
    await expect(ask(async () => { throw new Error("401"); })).rejects.toThrow("401");
    await expect(ask(async () => { throw new ModelCallError("temporary", "Busy.", { retryAfterMs: 0 }); })).rejects.toThrow(FailedAttemptError);
    expect(spent()).toBe(0);
    await expect(ask(async () => { throw new ModelCallError("lost", "Gone."); })).rejects.toThrow(FailedAttemptError);
    expect(spent()).toBeGreaterThan(0.02);
  });

  it("sends nothing when the money is gone or the store can't be reached", async () => {
    const complete = vi.fn(async () => reply());
    await ledger().reserve(1.999);
    expect((await ask(complete)).escalate).toBe(true);
    redis.down = "no reply";
    await expect(ask(complete)).rejects.toThrow("fetch failed");
    expect(complete).not.toHaveBeenCalled();
  });

  it("counts every byte a visitor typed as a token, so odd characters can't cost more than was set aside", async () => {
    const plain = { system: "", prompt: "", context: [] };
    const typed = "🧗".repeat(500);
    expect(worstCaseUsage({ ...plain, prompt: typed }, typed).cache_creation_input_tokens).toBeGreaterThanOrEqual(Buffer.byteLength(typed));
    // Even the longest prompt leaves room for dozens of questions in a day.
    expect(costUsd(worstCaseUsage({ ...plain, prompt: "x".repeat(MAX_CONTEXT_TOKENS * 4) }))).toBeLessThan(0.07);
  });
});

describe("a visitor's questions", () => {
  const questions = () => visitorQuestions(counts(), "secret", () => clock);

  it("stop after 10, even when asked at once, and start again the next day", async () => {
    const asked = await Promise.all(Array.from({ length: 15 }, () => questions().take("1.2.3.4")));
    expect(asked.filter(Boolean)).toHaveLength(10);
    expect(await questions().left("1.2.3.4")).toBe(0);
    expect(await questions().left("1.2.3.5")).toBe(10);
    clock = redis.now = NOON + 86_400_000;
    expect(await questions().left("1.2.3.4")).toBe(10);
  });

  it("can be given back, and looking counts nothing", async () => {
    const back = await questions().take("1.2.3.4");
    expect([await questions().left("1.2.3.4"), await questions().left("1.2.3.4")]).toEqual([9, 9]);
    await back!();
    expect(await questions().left("1.2.3.4")).toBe(10);
  });

  it("are kept under a scrambled address that changes every day and with the secret", async () => {
    await questions().take("203.0.113.7");
    clock += 86_400_000;
    await questions().take("203.0.113.7");
    await visitorQuestions(counts(), "other", () => clock).take("203.0.113.7");
    expect(redis.requests.some((r) => r.body.includes("203.0.113"))).toBe(false);
    expect(new Set([...redis.data.keys()].map((k) => k.split(":").at(-1))).size).toBe(3);
  });

  it("can't be counted without a secret, because a plain hash of an address can be guessed back", () => {
    expect(() => visitorQuestions(counts(), "")).toThrow(/without a secret/);
  });

  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:0DB8:0001:0002::9", "2001:db8:1:2"],
    ["2001:db8::1", "2001:db8:0:0"],
    ["::1", "0:0:0:0"],
    ["fe80::1%eth0", "fe80:0:0:0"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["unknown", "unknown"],
  ])("%s counts as %s", (ip, visitor) => expect(visitorAddress(ip)).toBe(visitor));
});
