/**
 * Live questions in the public demo, through the real route files (docs/specs/live-demo.md).
 * The real gate, counts, engine and Anthropic SDK run. Only `fetch` is a stand-in, for the
 * store and for the model, so nothing reaches the network.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEAREST_QUESTION_USD, IP_REQUESTS_PER_MINUTE } from "../../auth/limits.ts";
import { MAX_CONTEXT_TOKENS } from "../../engine/models/config.ts";
import { costUsd } from "../../engine/models/cost.ts";
import { clearDedupe, SYSTEM_PROMPT, worstCaseUsage } from "../../engine/respond.ts";
import { kbClient, STEPS } from "../../lib/kb/client.ts";
import type { AskInput, Step } from "../../lib/kb/types.ts";
import { MAX_QUESTION_CHARS } from "../../lib/kb/validate.ts";
import { fakeRedis, STORE_TOKEN, STORE_URL } from "../fixtures/fake-redis.ts";

vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  return { auth: vi.fn(async () => null), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
const mock = vi.hoisted(() => ({ on: false }));
vi.mock("../../engine/models/index.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/models/index.ts")>();
  // Under test the real choice is always mock mode.
  return { ...actual, isMockMode: () => mock.on, getProvider: async () => (await import("../../engine/models/anthropic.ts")).anthropicProvider };
});
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");
const liveRoute = await import("../../app/api/[tenant]/ask/live/route.ts");

const QUESTION = "Can I return a mattress?";
const QUOTE = /<clause id="([^"]+)"[^>]*>\n(.+)/;
let redis: ReturnType<typeof fakeRedis>;
let model: (prompt: string) => Response | Promise<Response>;
let asked: string[];
let logs: string[];

/** What the model says: the first rule it was given, quoted, or the words of `quote`. */
const says = (quote?: string) => (prompt: string) => {
  const [, clause_id, words] = QUOTE.exec(prompt)!;
  const text = JSON.stringify({ answer: "Yes.", citations: [{ clause_id, quote: quote ?? words }], confidence: "high", escalate: false, escalate_reason: null });
  return Response.json({ id: "m", type: "message", role: "assistant", model: "m", content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 100 } });
};
const refuses = (status: number) => () => Response.json({ type: "error", error: { type: "e", message: "e" } }, { status, headers: { "retry-after-ms": "1" } });

let visitor = 0;
let minute = 0;
/** The browser's own client, wired to the routes. Each request comes from the address given, spread over addresses' per-minute limit by the caller. */
function client(tenant = "halden-goods", ip = `198.51.100.${++visitor % 250}`) {
  const headers = (init?: RequestInit) => ({ ...(init?.headers as Record<string, string>), "x-forwarded-for": ip });
  return kbClient(tenant, {
    fetch: (async (url: string, init?: RequestInit) => {
      const req = new Request(`http://localhost${url}`, { ...init, headers: headers(init) });
      const route = { params: Promise.resolve({ tenant }) };
      return url.endsWith("/live") ? liveRoute.GET(req, route) : init?.method === "POST" ? askRoute.POST(req, route) : askRoute.GET(req, route);
    }) as typeof fetch,
  });
}
const watch = async (kb = client(), input: AskInput = { question: QUESTION }) => {
  const steps: Step[] = [];
  return { reply: await kb.ask(input, (s) => steps.push(s)), steps: steps.map((s) => s.step) };
};
const spent = () => [...redis.data].filter(([k]) => k.startsWith("spent:")).reduce((n, [, v]) => n + v.n, 0) / 1e6;
const counted = () => [...redis.data].filter(([k]) => k.startsWith("asked:")).reduce((n, [, v]) => n + v.n, 0);

beforeEach(() => {
  // A minute further each time, so the limit of 20 a minute never meets the last test's requests.
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-26T12:00:00Z") + ++minute * 60_000 });
  redis = fakeRedis();
  const store = globalThis.fetch;
  asked = [];
  logs = [];
  mock.on = false;
  model = says();
  vi.stubGlobal("fetch", async (url: string | URL, init: RequestInit) => {
    if (new URL(url).hostname !== "api.anthropic.com") return store(url, init);
    asked.push((JSON.parse(String(init.body)) as { messages: { content: string }[] }).messages[0]!.content);
    return model(asked.at(-1)!);
  });
  for (const [k, v] of Object.entries({ DEMO_MODE: "readonly", DEMO_LIVE: "on", ANTHROPIC_API_KEY: "test", KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: STORE_TOKEN })) vi.stubEnv(k, v);
  for (const how of ["log", "error"] as const) vi.spyOn(console, how).mockImplementation((...words) => void logs.push(words.join(" ")));
  clearDedupe();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a visitor's own question", () => {
  it.each(["halden-goods", "brightwater-labs", "mine"])("%s: tells its steps, then an answer that quotes a document, with nobody signed in", async (tenant) => {
    const { reply, steps } = await watch(client(tenant), { question: "What is the cancellation and refund policy?" });
    expect(steps).toEqual(["search", "pick", "write", "check"]);
    expect(reply).toMatchObject({ ok: true, data: { tenant, escalate: false, provider: "anthropic", as_of: "2026-12-26" } });
    expect([asked.length, counted()]).toEqual([1, 1]);
    expect(spent()).toBeCloseTo(0.003, 6);
  });

  it("sends each step when it happens, not at the end", async () => {
    let reply!: () => void;
    model = (prompt) => new Promise((r) => (reply = () => r(says()(prompt))));
    const steps: string[] = [];
    const answer = client().ask({ question: QUESTION }, (s) => steps.push(s.step));
    await vi.waitFor(() => expect(steps).toEqual(["search", "pick", "write"]));
    reply();
    expect((await answer).ok).toBe(true);
  });

  it("is sent in a way nothing on the road holds back", async () => {
    const res = await askRoute.POST(new Request("http://localhost/api/halden-goods/ask", { method: "POST", headers: { accept: STEPS, "x-forwarded-for": "192.0.2.1" }, body: JSON.stringify({ question: QUESTION }) }), { params: Promise.resolve({ tenant: "halden-goods" }) });
    expect(res.headers.get("cache-control")).toBe("no-store, no-transform");
    await res.text();
  });

  it("goes on when its visitor leaves, and someone who joins gets the answer and pays nothing", async () => {
    let reply!: () => void;
    model = (prompt) => new Promise((r) => (reply = () => r(says()(prompt))));
    const res = await askRoute.POST(new Request("http://localhost/api/halden-goods/ask", { method: "POST", headers: { accept: STEPS, "x-forwarded-for": "192.0.2.2" }, body: JSON.stringify({ question: QUESTION }) }), { params: Promise.resolve({ tenant: "halden-goods" }) });
    const joined = watch();
    await vi.waitFor(() => expect([asked.length, counted()]).toEqual([1, 2]));
    await res.body!.cancel();
    reply();
    expect(await joined).toMatchObject({ reply: { ok: true }, steps: ["search", "pick", "write", "check"] });
    expect(spent()).toBeCloseTo(0.003, 6);
    await vi.waitFor(() => expect(logs).toHaveLength(2));
    expect(logs.map((l) => /\$[\d.]+/.exec(l)![0]).sort()).toEqual(["$0.0000", "$0.0030"]);
  });

  it("that no rule matches is one of the 10, and costs nothing", async () => {
    const { reply, steps } = await watch(client(), { question: "zzz qqq" });
    expect(reply).toMatchObject({ ok: true, data: { escalate: true, citations: [] } });
    expect([steps, asked.length, counted(), spent()]).toEqual([["search", "pick"], 0, 1, 0]);
  });

  it("works without the steps too", async () => {
    expect(await client().ask({ question: QUESTION })).toMatchObject({ ok: true, data: { escalate: false } });
  });

  it("marked as recorded, plays the recording: no model, nothing counted", async () => {
    const kb = client();
    const listed = await kb.demoQuestions();
    const { question, as_of } = (listed.ok ? listed.data : [])[0]!;
    expect(await watch(kb, { question, as_of, recorded: true })).toMatchObject({ reply: { ok: true, data: { replay: { replayed: true } } }, steps: [] });
    expect([asked.length, redis.requests.length]).toEqual([0, 0]);
  });

  it("is never written to a log. Its cost, its time and how it ended are", async () => {
    await watch();
    model = refuses(401);
    await watch(client(), { question: "Can I return a rug?" });
    expect(logs[0]).toMatch(/^Live question \(halden-goods\): answered, \$0\.0030, \d+ ms$/);
    model = (prompt) => (asked.length % 2 ? says("Not in any rule, word for word.")(prompt) : refuses(401)());
    asked.length = 0;
    await watch(client(), { question: "Can I return a lamp?" });
    expect(logs.join("\n")).toMatch(/AuthenticationError, \$0\.0030/);
    expect(logs.join("\n")).not.toMatch(/mattress|rug|lamp|198\.51/);
  });
});

describe("the limits", () => {
  it("the 11th question of a day is refused, says when to come back, and the page knows before anyone types", async () => {
    const kb = client();
    expect(await kb.demoLive()).toEqual({ ok: true, data: { live: true } });
    for (let i = 0; i < 10; i++) expect((await watch(kb, { question: `${QUESTION} ${i}` })).reply.ok).toBe(true);
    const refused = { ok: false, status: 429, state: "limit_reached", retry_after_seconds: expect.any(Number) };
    expect((await watch(kb)).reply).toMatchObject(refused);
    expect(await kb.demoLive()).toMatchObject(refused);
    expect(asked).toHaveLength(10);
    expect(await client().demoLive()).toEqual({ ok: true, data: { live: true } });
  });

  it("with the day's money gone nothing is asked, and the question isn't used up", async () => {
    redis.data.set("spent:2026-12-26", { n: 1_990_000, until: Infinity });
    const refused = { ok: false, status: 429, state: "budget_spent", retry_after_seconds: expect.any(Number) };
    expect((await watch()).reply).toMatchObject(refused);
    expect(await client().ask({ question: QUESTION })).toMatchObject(refused);
    expect(await client().demoLive()).toMatchObject(refused);
    expect([asked.length, counted(), spent()]).toEqual([0, 0, 1.99]);
  });

  it("the page's check leaves room for the dearest question there is", () => {
    const typed = "€".repeat(MAX_QUESTION_CHARS);
    const prompt = typed + "x".repeat(MAX_CONTEXT_TOKENS * 4 + 500);
    expect(costUsd(worstCaseUsage({ system: SYSTEM_PROMPT, prompt, context: [] }, typed))).toBeLessThanOrEqual(DEAREST_QUESTION_USD);
  });

  it("20 requests a minute still holds, counted without the store", async () => {
    redis.down = "error";
    const kb = client();
    for (let i = 0; i < IP_REQUESTS_PER_MINUTE; i++) await kb.demoQuestions();
    expect(await kb.ask({ question: QUESTION })).toMatchObject({ status: 429, state: "rate_limited" });
  });
});

describe("a question that fails", () => {
  const unavailable = { ok: false, status: 503, state: "live_unavailable" };
  it.each([
    ["the model is down", () => (model = refuses(529)), { ok: false, status: 502, state: "server_error" }, 0],
    ["the connection to the model drops", () => (model = () => { throw new TypeError("fetch failed"); }), { ok: false, status: 502, state: "server_error" }, 0.03],
    ["the AI key is refused", () => (model = refuses(401)), unavailable, 0],
    ["the account is out of credit", () => (model = refuses(400)), unavailable, 0],
    ["there is no model, only the made-up one", () => (mock.on = true), unavailable, 0],
  ])("%s: gives itself back, with and without steps", async (_, breakIt, failure, atLeast) => {
    breakIt();
    expect((await watch()).reply).toMatchObject(failure);
    clearDedupe();
    expect(await client().ask({ question: QUESTION })).toMatchObject(failure);
    expect(counted()).toBe(0);
    expect(spent()).toBeGreaterThanOrEqual(atLeast);
    if (!atLeast) expect(spent()).toBe(0);
  });

  it("with no model set up, the page says so before anyone types", async () => {
    mock.on = true;
    expect(await client().demoLive()).toMatchObject(unavailable);
  });

  it("three people on one failing run: each is told, and each gets the question back", async () => {
    let fail!: () => void;
    model = () => new Promise((r) => (fail = () => r(refuses(401)())));
    let writing = 0;
    const join = () => client().ask({ question: QUESTION }, ({ step }) => void (step === "write" && writing++));
    const all = [join(), join(), join()];
    await vi.waitFor(() => expect([asked.length, counted(), writing]).toEqual([1, 3, 3]));
    fail();
    for (const reply of await Promise.all(all)) expect(reply).toMatchObject(unavailable);
    expect([asked.length, counted(), spent()]).toEqual([1, 0, 0]);
  });

  it("the store can't be reached: nothing is asked, and the page says so", async () => {
    redis.down = "no reply";
    expect((await watch()).reply).toMatchObject(unavailable);
    expect(await client().demoLive()).toMatchObject(unavailable);
    expect(asked).toHaveLength(0);
  });

  it("a reply that breaks off halfway rejects, as a lost connection does", async () => {
    const half = async () => new Response('{"step":{"step":"search","rules":3}}\n{"ans', { headers: { "content-type": STEPS } });
    await expect(kbClient("x", { fetch: half as unknown as typeof fetch }).ask({ question: "q" }, () => {})).rejects.toThrow();
  });
});

describe("the full app, signed in", () => {
  it("gives a question back when it fails after its steps have begun", async () => {
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("AUTH_ALLOWLIST", "ada@example.com");
    const { auth, store } = await import("../../auth/config.ts");
    vi.mocked(auth as () => Promise<unknown>).mockResolvedValue({ user: { email: "ada@example.com" } });
    const back = vi.spyOn(store, "decr");
    model = refuses(401);
    const { reply, steps } = await watch();
    expect(reply).toMatchObject({ ok: false, status: 502, state: "server_error" });
    expect(steps).toEqual(["search", "pick", "write"]);
    expect(back).toHaveBeenCalledTimes(1);
  });
});

describe("with DEMO_LIVE off", () => {
  it("the demo is what it was: recorded answers, no store, no model", async () => {
    vi.stubEnv("DEMO_LIVE", "");
    expect(await client().demoLive()).toEqual({ ok: true, data: { live: false } });
    expect(await client().ask({ question: "Is this recorded?" })).toMatchObject({ data: { replay: { replayed: false } } });
    expect([asked.length, redis.requests.length]).toEqual([0, 0]);
  });
});
