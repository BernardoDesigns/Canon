import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeGate, type GateDeps, type GateUser } from "../../auth/gate.ts";
import { IP_REQUESTS_PER_MINUTE, QUESTIONS_PER_USER_PER_DAY } from "../../auth/limits.ts";
import { memoryStore } from "../../auth/store.ts";
import { parseAllowlist } from "../../auth/allowlist.ts";

const ALLOWED = "ada@example.com";
let clock = Date.parse("2026-11-22T12:00:00Z");

function setup(user: GateUser | null, allow = ALLOWED, extra: Partial<GateDeps> = {}) {
  const store = memoryStore(() => clock);
  const gate = makeGate({
    session: async () => user, store, allowlist: () => parseAllowlist(allow), now: () => clock,
    reviewers: () => parseAllowlist(ALLOWED), hosted: () => false, demoMode: () => null, ...extra,
  });
  // Stands in for a route that would create a model provider: if it runs, the gate let the request through.
  const handler = vi.fn(async (_req: Request, ctx: { tenant: { id: string }; user: GateUser }) => Response.json({ tenant: ctx.tenant.id, user: ctx.user.email }));
  const demo = vi.fn(async (_req: Request, ctx: { tenant: { id: string } }) => Response.json({ replay: ctx.tenant.id }));
  const ask = gate(handler, { question: true, demo });
  const read = gate(handler);
  const write = gate(handler, { reviewWrite: true });
  return { gate, handler, demo, ask, read, write };
}
const req = (ip = "203.0.113.7", body?: unknown) =>
  new Request("http://localhost/api/halden-goods/ask", { method: "POST", headers: { "x-forwarded-for": ip, "content-type": "application/json" }, body: JSON.stringify(body ?? { question: "q" }) });
const route = (tenant = "halden-goods") => ({ params: Promise.resolve({ tenant }) });

let fetchSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  clock = Date.parse("2026-11-22T12:00:00Z");
  fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => { throw new Error("no network in gate tests"); });
});
afterEach(() => fetchSpy.mockRestore());

describe("withAuthorizedTenant (plan 7.2)", () => {
  it("signed out: 401 before any model call", async () => {
    const { ask, handler } = setup(null);
    const res = await ask(req(), route());
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ state: "signed_out" });
    expect(handler).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("signed in but not on the allowlist: 403", async () => {
    const { ask, handler } = setup({ email: "eve@example.com" });
    const res = await ask(req(), route());
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ state: "not_allowed" });
    expect(handler).not.toHaveBeenCalled();
  });

  it(`allowlisted user over ${QUESTIONS_PER_USER_PER_DAY} questions a day: limit reached`, async () => {
    const { ask, handler } = setup({ email: ALLOWED });
    // A new IP each time so the per-IP limit stays out of the way.
    for (let i = 0; i < QUESTIONS_PER_USER_PER_DAY; i++) expect((await ask(req(`198.51.100.${i}`), route())).status).toBe(200);
    const res = await ask(req("198.51.100.250"), route());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ state: "limit_reached" });
    expect(handler).toHaveBeenCalledTimes(QUESTIONS_PER_USER_PER_DAY);
  });

  it("a question given back by the route and by the gate goes back once, also when the reply was already a 200", async () => {
    const store = memoryStore(() => clock);
    const decr = vi.spyOn(store, "decr");
    const { gate } = setup({ email: ALLOWED }, ALLOWED, { store });
    const fails = (status: number) => gate(async (_req, { giveBack }) => (await giveBack(), await giveBack(), new Response(null, { status })), { question: true });
    await fails(502)(req(), route());
    expect(decr).toHaveBeenCalledTimes(1);
    await fails(200)(req(), route());
    expect(decr).toHaveBeenCalledTimes(2);
  });

  it("the limit reply says how many seconds are left until midnight UTC, rounded up, never 0, never over a day", async () => {
    const wait = async (at: string) => {
      clock = Date.parse(at);
      const { ask } = setup({ email: ALLOWED });
      for (let i = 0; i < QUESTIONS_PER_USER_PER_DAY; i++) await ask(req(`198.51.100.${i}`), route());
      const res = await ask(req("198.51.100.250"), route());
      expect(res.status).toBe(429);
      return res.headers.get("Retry-After");
    };
    expect(await wait("2026-11-22T23:57:00Z")).toBe("180");
    expect(await wait("2026-11-22T23:57:00.500Z")).toBe("180");
    expect(await wait("2026-11-22T23:59:59.999Z")).toBe("1");
    expect(await wait("2026-11-23T00:00:00Z")).toBe("86400");
  });
});

describe("the gate, further", () => {
  it("lets an allowlisted user through, case-insensitively, with the tenant from the route", async () => {
    const { ask } = setup({ email: "Ada@Example.com" });
    const res = await ask(req(), route());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ tenant: "halden-goods", user: "Ada@Example.com" });
  });

  it("ignores a tenant in the request body", async () => {
    const { ask } = setup({ email: ALLOWED });
    const res = await ask(req(undefined, { question: "q", tenant: "brightwater-labs" }), route("halden-goods"));
    expect((await res.json()).tenant).toBe("halden-goods");
  });

  it("refuses unknown or tampered tenants with 404, after auth", async () => {
    const { ask, handler } = setup({ email: ALLOWED });
    for (const t of ["nope", "../halden-goods", "halden-goods/../brightwater-labs", ""]) {
      const res = await ask(req(), route(t));
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({ state: "unknown_tenant" });
    }
    expect(handler).not.toHaveBeenCalled();
  });

  it("an empty allowlist lets nobody in", async () => {
    const { ask } = setup({ email: ALLOWED }, "");
    expect((await ask(req(), route())).status).toBe(403);
  });

  it("the daily cap is per person and resets at midnight UTC", async () => {
    const { ask } = setup({ email: ALLOWED });
    for (let i = 0; i <= QUESTIONS_PER_USER_PER_DAY; i++) await ask(req(`198.51.100.${i}`), route());
    expect((await ask(req("192.0.2.1"), route())).status).toBe(429);
    clock = Date.parse("2026-11-23T00:00:01Z");
    expect((await ask(req("192.0.2.2"), route())).status).toBe(200);
  });

  it("a failed request gives its question back, whether it returns an error or throws", async () => {
    const { ask, handler } = setup({ email: ALLOWED });
    const replies = [() => Response.json({}, { status: 400 }), () => Response.json({}, { status: 502 }), () => { throw new Error("boom"); }];
    for (let i = 0; i < 40; i++) {
      handler.mockImplementationOnce(async () => replies[i % 3]!());
      const outcome = await ask(req(`198.51.100.${i}`), route()).then((r) => r.status, (e: Error) => e.message);
      expect(outcome).toBe([400, 502, "boom"][i % 3]);
    }
    for (let i = 0; i < QUESTIONS_PER_USER_PER_DAY; i++) expect((await ask(req(`192.0.2.${i}`), route())).status).toBe(200);
    expect((await ask(req("192.0.2.200"), route())).status).toBe(429);
  });

  it("parallel requests can't slip past the cap, and being refused doesn't use a question", async () => {
    const { ask, handler } = setup({ email: ALLOWED });
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    handler.mockImplementation(async () => { await held; return Response.json({}, { status: 502 }); });
    const all = Array.from({ length: QUESTIONS_PER_USER_PER_DAY + 5 }, (_, i) => ask(req(`198.51.100.${i}`), route()));
    await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(QUESTIONS_PER_USER_PER_DAY));
    release();
    const statuses = (await Promise.all(all)).map((r) => r.status);
    expect(statuses.filter((s) => s === 429)).toHaveLength(5);
    // All 25 failed and 5 were refused, so nothing was used.
    handler.mockImplementation(async () => Response.json({ tenant: "", user: "" }));
    for (let i = 0; i < QUESTIONS_PER_USER_PER_DAY; i++) expect((await ask(req(`192.0.2.${i}`), route())).status).toBe(200);
    expect((await ask(req("192.0.2.200"), route())).status).toBe(429);
  });

  it("a request that fails after midnight gives back yesterday's question, not today's", async () => {
    const { ask, handler } = setup({ email: ALLOWED });
    clock = Date.parse("2026-11-22T23:59:59Z");
    handler.mockImplementationOnce(async () => { clock = Date.parse("2026-11-23T00:00:30Z"); await ask(req("192.0.2.250"), route()); return Response.json({}, { status: 502 }); });
    await ask(req("192.0.2.251"), route());
    for (let i = 1; i < QUESTIONS_PER_USER_PER_DAY; i++) expect((await ask(req(`192.0.2.${i}`), route())).status).toBe(200);
    expect((await ask(req("192.0.2.200"), route())).status).toBe(429);
  });

  it("read-only routes don't count toward the daily cap", async () => {
    const { read } = setup({ email: ALLOWED });
    for (let i = 0; i < QUESTIONS_PER_USER_PER_DAY + 5; i++) expect((await read(req(`198.51.100.${i}`), route())).status).toBe(200);
  });

  it(`rate limits one IP after ${IP_REQUESTS_PER_MINUTE} requests a minute, before checking the session`, async () => {
    const { ask, handler } = setup(null);
    for (let i = 0; i < IP_REQUESTS_PER_MINUTE; i++) expect((await ask(req(), route())).status).toBe(401);
    const res = await ask(req(), route());
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ state: "rate_limited" });
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await ask(req("203.0.113.8"), route())).status).toBe(401); // another address is unaffected
    clock += 60_000;
    expect((await ask(req(), route())).status).toBe(401); // next minute, allowed again
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("review writes are owner-only and local-only", () => {
  const BO = "bo@example.com"; // on the allowlist, not a reviewer
  const both = `${ALLOWED},${BO}`;

  it("a reviewer on a local copy can write", async () => {
    const { write, handler } = setup({ email: ALLOWED }, both);
    expect((await write(req(), route())).status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
  });
  it("allowlisted but not on AUTH_REVIEWERS: 403 not_reviewer, and reading stays open", async () => {
    const { write, read, handler } = setup({ email: BO }, both);
    const res = await write(req(), route());
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ state: "not_reviewer" });
    expect(handler).not.toHaveBeenCalled();
    expect((await read(req("203.0.113.9"), route())).status).toBe(200);
  });
  it("an empty AUTH_REVIEWERS lets nobody write", async () => {
    const { write } = setup({ email: ALLOWED }, both, { reviewers: () => parseAllowlist("") });
    expect(await (await write(req(), route())).json()).toMatchObject({ state: "not_reviewer" });
  });
  it("on a hosted deployment even a reviewer is refused, with the local-only message", async () => {
    const { write, read, handler } = setup({ email: ALLOWED }, both, { hosted: () => true });
    const res = await write(req(), route());
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ state: "review_local_only", error: expect.stringMatching(/^Review is local-only in v1/) });
    expect(handler).not.toHaveBeenCalled();
    expect((await read(req("203.0.113.9"), route())).status).toBe(200); // reading decisions still works there
  });
  it("signed out still gets 401 first", async () => {
    const { write } = setup(null, both, { hosted: () => true });
    expect((await write(req(), route())).status).toBe(401);
  });
});

describe("read-only demo mode", () => {
  const demoMode = () => "readonly" as const;

  it("serves the demo handler to everyone, signed out included, and never the real handler", async () => {
    const { ask, handler, demo } = setup(null, ALLOWED, { demoMode });
    const res = await ask(req(), route());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ replay: "halden-goods" });
    expect(demo).toHaveBeenCalledTimes(1);
    expect(handler).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("doesn't count replays toward the daily question cap", async () => {
    const { ask } = setup({ email: ALLOWED }, ALLOWED, { demoMode });
    for (let i = 0; i < QUESTIONS_PER_USER_PER_DAY + 5; i++) expect((await ask(req(`198.51.100.${i}`), route())).status).toBe(200);
  });
  it("still checks the tenant and the IP limit", async () => {
    const { ask, demo } = setup(null, ALLOWED, { demoMode });
    expect((await ask(req(), route("../brightwater-labs"))).status).toBe(404);
    for (let i = 0; i < IP_REQUESTS_PER_MINUTE; i++) await ask(req("192.0.2.50"), route());
    expect((await ask(req("192.0.2.50"), route())).status).toBe(429);
    expect(demo).toHaveBeenCalledTimes(IP_REQUESTS_PER_MINUTE);
  });
  it("refuses review writes, even from a reviewer, with a demo message", async () => {
    const { write, handler } = setup({ email: ALLOWED }, ALLOWED, { demoMode });
    expect(await (await write(req(), route())).json()).toMatchObject({ state: "demo_readonly" });
    expect(handler).not.toHaveBeenCalled();
  });
  it("routes without a demo handler keep the normal sign-in gate", async () => {
    const { read } = setup(null, ALLOWED, { demoMode });
    expect((await read(req(), route())).status).toBe(401);
  });
});

