/**
 * Picking a demo question never calls a model, proven at the server boundary
 * (docs/specs/s4b-1c-demo-page.md, build notes). Every recorded question of the
 * two example companies and of the climbing gym goes through the real `ask` route in read-only demo mode, the way the
 * page sends it, while creating a model provider fails the test.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoResponses } from "../../lib/kb/types.ts";

vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  // Nobody signed in: the demo is public.
  return { auth: vi.fn(async () => null), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
vi.mock("../../engine/models/index.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/models/index.ts")>();
  return {
    ...actual,
    getProvider: vi.fn(async () => {
      throw new Error("A model provider was created in read-only demo mode.");
    }),
  };
});

const { getProvider } = await import("../../engine/models/index.ts");
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");

const ROOT = path.resolve(import.meta.dirname, "../..");
/** What is recorded in each root: the example companies' together, and "Your company"'s in its own. */
const entries = ["demo/responses.json", "demo/mine/demo/responses.json"].flatMap((file) => (JSON.parse(readFileSync(path.join(ROOT, file), "utf8")) as DemoResponses).entries);
const TENANTS = ["halden-goods", "brightwater-labs", "mine"];

let ip = 0;
/** Each from its own address, so the per-minute limit never gets in the way. */
const request = (tenant: string, init: RequestInit = {}) =>
  new Request(`http://localhost/api/${tenant}/ask`, { ...init, headers: { "content-type": "application/json", "x-forwarded-for": `10.9.${Math.floor(++ip / 250)}.${ip % 250}` } });
const params = (tenant: string) => ({ params: Promise.resolve({ tenant }) });

const saved = process.env.DEMO_MODE;
beforeAll(() => {
  process.env.DEMO_MODE = "readonly";
});
afterAll(() => {
  if (saved === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = saved;
});
beforeEach(() => {
  vi.mocked(getProvider).mockClear();
});

describe("read-only demo mode, through the real ask route", () => {
  it("has recorded questions for every company", () => {
    for (const tenant of TENANTS) expect(entries.filter((e) => e.tenant === tenant).length, tenant).toBeGreaterThan(0);
  });

  for (const tenant of TENANTS) {
    it(`${tenant}: listing, then picking every recorded question with its own date, never creates a model provider`, async () => {
      const listed = await askRoute.GET(request(tenant), params(tenant));
      expect(listed.status).toBe(200);
      const questions = (await listed.json()) as { question: string; as_of: string }[];
      expect(questions.length).toBe(entries.filter((e) => e.tenant === tenant).length);

      for (const { question, as_of } of questions) {
        const res = await askRoute.POST(request(tenant, { method: "POST", body: JSON.stringify({ question, as_of }) }), params(tenant));
        expect(res.status, question).toBe(200);
        const answer = await res.json();
        expect(answer, question).toMatchObject({ tenant, question, as_of, replay: { replayed: true } });
      }
      expect(getProvider).not.toHaveBeenCalled();
    });
  }

  it("one company's questions are never answered in another", async () => {
    const { question, as_of } = entries.find((e) => e.tenant === "mine")!;
    for (const [tenant, replayed] of [["mine", true], ["halden-goods", false]] as const) {
      const res = await askRoute.POST(request(tenant, { method: "POST", body: JSON.stringify({ question, as_of }) }), params(tenant));
      expect(await res.json(), tenant).toMatchObject({ tenant, replay: { replayed } });
    }
  });

  it("a question with no recording gets the not-in-demo handoff, and no model either", async () => {
    const tenant = TENANTS[0]!;
    const body = JSON.stringify({ question: "Is this question recorded anywhere?", as_of: "2026-11-22" });
    const res = await askRoute.POST(request(tenant, { method: "POST", body }), params(tenant));
    expect(await res.json()).toMatchObject({ escalate: true, provider: "replay", replay: { replayed: false } });
    expect(getProvider).not.toHaveBeenCalled();
  });
});
