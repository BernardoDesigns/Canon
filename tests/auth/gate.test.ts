import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeGate, type GateUser } from "../../auth/gate.ts";
import { IP_REQUESTS_PER_MINUTE, QUESTIONS_PER_USER_PER_DAY } from "../../auth/limits.ts";
import { memoryStore } from "../../auth/store.ts";
import { parseAllowlist } from "../../auth/allowlist.ts";

const ALLOWED = "ada@example.com";
let clock = Date.parse("2026-11-22T12:00:00Z");

function setup(user: GateUser | null, allow = ALLOWED) {
  const store = memoryStore(() => clock);
  const gate = makeGate({ session: async () => user, store, allowlist: () => parseAllowlist(allow), now: () => clock });
  // Stands in for a route that would create a model provider: if it runs, the gate let the request through.
  const handler = vi.fn(async (_req: Request, ctx: { tenant: { id: string }; user: GateUser }) => Response.json({ tenant: ctx.tenant.id, user: ctx.user.email }));
  const ask = gate(handler, { question: true });
  const read = gate(handler);
  return { handler, ask, read };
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
