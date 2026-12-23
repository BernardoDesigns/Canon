/**
 * A company's open questions in one call (docs/specs/open-questions.md), read through
 * the real route from the real wiki. Only the session is fake.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { OpenQuestion } from "../../lib/kb/types.ts";

vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  return { auth: vi.fn(), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
vi.mock("../../engine/models/index.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/models/index.ts")>();
  return { ...actual, getProvider: vi.fn(actual.getProvider) };
});
vi.mock("../../engine/wiki.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/wiki.ts")>();
  return { ...actual, loadWiki: vi.fn(actual.loadWiki) };
});

const { auth } = await import("../../auth/config.ts");
const { getProvider } = await import("../../engine/models/index.ts");
const { loadWiki } = await import("../../engine/wiki.ts");
const { fixtureClient } = await import("../../lib/kb/fixtures/index.ts");
const { openQuestions } = await import("../../lib/kb/server.ts");
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");
const questionsRoute = await import("../../app/api/[tenant]/questions/route.ts");
const wikiRoute = await import("../../app/api/[tenant]/wiki/route.ts");

const TENANTS = ["halden-goods", "brightwater-labs"];
const ADA = "ada@example.com";

const signedInAs = (email: string | null) => vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue(email ? { user: { email } } : null);
let ip = 0;
/** Each request from its own address, so the per-minute limit never gets in the way. */
const request = (url: string, body?: unknown) =>
  new Request(`http://localhost${url}`, {
    headers: { "content-type": "application/json", "x-forwarded-for": `10.8.0.${++ip % 250}` },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
const get = (tenant: string) => questionsRoute.GET(request(`/api/${tenant}/questions`), { params: Promise.resolve({ tenant }) });
const read = async (tenant: string) => {
  const res = await get(tenant);
  expect(res.status, tenant).toBe(200);
  return (await res.json()) as OpenQuestion[];
};

const ENV_KEYS = ["AUTH_ALLOWLIST", "DEMO_MODE"] as const;
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
beforeEach(() => {
  process.env.AUTH_ALLOWLIST = ADA;
  delete process.env.DEMO_MODE;
  signedInAs(ADA);
});
afterAll(() => {
  for (const k of ENV_KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
});

describe("what the list holds", () => {
  it("Halden: the refund disagreement with both documents, and the gift card gap with none", async () => {
    const [refund, gifts, ...rest] = await read("halden-goods");
    expect(rest).toEqual([]);
    expect(refund).toEqual({
      id: "refund-timing",
      kind: "conflict",
      title: "How long does a refund take, 10 business days or 5 days?",
      note: "The Terms of Service say refunds take 10 business days, the shipping page says 5 days.",
      owner: "unassigned",
      status: "open",
      opened: "2026-11-22",
      sources: [
        { path: "raw/halden-goods/2026-11-20/terms-of-service.md", title: expect.any(String) },
        { path: "raw/halden-goods/2026-11-20/shipping.html", title: expect.any(String) },
      ],
      about: [{ id: "halden-goods/conflicts/refund-timing", type: "conflict", title: "Refund timing: 10 business days vs 5 days" }],
    });
    expect(gifts).toMatchObject({ id: "gift-cards", kind: "gap", sources: [], about: [] });
  });
  it("Brightwater: the missing policy and the planted instruction", async () => {
    const list = await read("brightwater-labs");
    expect(list.map((q) => [q.id, q.kind])).toEqual([["remote-work-policy", "missing-source"], ["product-faq-instruction", "planted-instructions"]]);
    expect(list[0]!.about.map((p) => p.type).sort()).toEqual(["clause", "source", "topic"]);
  });
  it("names every document by its title, never by its path", async () => {
    for (const t of TENANTS) for (const q of await read(t)) for (const s of q.sources) expect(s.title, q.id).not.toContain("/");
  });
  it("is empty for a company with nothing open", () => {
    expect(openQuestions({ pages: [], rootFiles: { "open-questions.md": "# Open questions\n\nNone.\n" } })).toEqual([]);
    expect(openQuestions({ pages: [], rootFiles: {} })).toEqual([]);
  });
});

describe("who can read it", () => {
  it("never shows another company's questions", async () => {
    expect(JSON.stringify(await read("halden-goods"))).not.toContain("brightwater");
    expect(JSON.stringify(await read("brightwater-labs"))).not.toContain("halden");
  });
  it("needs the same sign-in as asking", async () => {
    for (const [email, status, state] of [[null, 401, "signed_out"], ["eve@example.com", 403, "not_allowed"]] as [string | null, number, string][]) {
      signedInAs(email);
      const res = await get("halden-goods");
      expect([res.status, (await res.json()).state]).toEqual([status, state]);
    }
  });
  it("the read-only demo is open to everyone, with the same list, and an unknown company is not found", async () => {
    const live = await read("halden-goods");
    process.env.DEMO_MODE = "readonly";
    signedInAs(null);
    expect(await read("halden-goods")).toEqual(live);
    const res = await get("nope");
    expect([res.status, (await res.json()).error]).toEqual([404, "No such knowledge base."]);
  });
  it("never calls a model, and leaves all 25 questions", async () => {
    vi.mocked(getProvider).mockClear();
    for (let i = 0; i < 30; i++) await read("halden-goods");
    expect(getProvider).not.toHaveBeenCalled();
    const ask = () => askRoute.POST(request("/api/halden-goods/ask", { question: "How long do I have to return something?" }), { params: Promise.resolve({ tenant: "halden-goods" }) });
    for (let i = 0; i < 25; i++) expect((await ask()).status).toBe(200);
    expect((await ask()).status).toBe(429);
  });
});

describe("Storybook's copy", () => {
  it("gives the same list as the route", async () => {
    for (const t of TENANTS) expect(await fixtureClient(t).questions()).toEqual({ ok: true, data: await read(t) });
  });
  it("empty gives none, error fails, loading never answers", async () => {
    expect(await fixtureClient("halden-goods", "empty").questions()).toEqual({ ok: true, data: [] });
    expect(await fixtureClient("halden-goods", "error").questions()).toMatchObject({ ok: false, status: 429 });
    const winner = await Promise.race([fixtureClient("halden-goods", "loading").questions(), new Promise((r) => setTimeout(() => r("pending"), 20))]);
    expect(winner).toBe("pending");
  });
});

it("the Wiki list reads the wiki pages once itself, not twice", async () => {
  vi.mocked(loadWiki).mockClear();
  expect((await wikiRoute.GET(request("/api/halden-goods/wiki"), { params: Promise.resolve({ tenant: "halden-goods" }) })).status).toBe(200);
  // Once for the index and once for the pages. It was twice each.
  expect(vi.mocked(loadWiki)).toHaveBeenCalledTimes(2);
});
