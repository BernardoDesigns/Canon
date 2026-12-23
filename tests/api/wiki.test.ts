/**
 * The whole wiki in one call (docs/specs/s2a-wiki-data.md), read through the real
 * route from the real wiki and source files. Only the session is fake.
 */
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthorizedTenant } from "../../auth/gate.ts";
import type { WikiRule } from "../../lib/kb/types.ts";

vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  return { auth: vi.fn(), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
vi.mock("../../engine/models/index.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/models/index.ts")>();
  return { ...actual, getProvider: vi.fn(actual.getProvider) };
});

const { auth } = await import("../../auth/config.ts");
const { getProvider } = await import("../../engine/models/index.ts");
const { readIndex } = await import("../../engine/indexer.ts");
const { sourceText } = await import("../../engine/raw.ts");
const { normalize } = await import("../../engine/text.ts");
const { fixtureClient, fixtures } = await import("../../lib/kb/fixtures/index.ts");
const { clausesInForce } = await import("../../lib/kb/server.ts");
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");
const wikiRoute = await import("../../app/api/[tenant]/wiki/route.ts");

const ROOT = path.resolve(import.meta.dirname, "../..");
const TENANTS = ["halden-goods", "brightwater-labs"];
const ADA = "ada@example.com";

const signedInAs = (email: string | null) => vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue(email ? { user: { email } } : null);
let ip = 0;
/** Each request from its own address, so the per-minute limit never gets in the way. */
const request = (url: string, body?: unknown) =>
  new Request(`http://localhost${url}`, {
    headers: { "content-type": "application/json", "x-forwarded-for": `10.9.${Math.floor(++ip / 250)}.${ip % 250}` },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
const get = (tenant: string) => wikiRoute.GET(request(`/api/${tenant}/wiki`), { params: Promise.resolve({ tenant }) });
const read = async (tenant: string) => {
  const res = await get(tenant);
  expect(res.status, tenant).toBe(200);
  return (await res.json()) as WikiRule[];
};
const ask = (tenant: string, body: unknown) => askRoute.POST(request(`/api/${tenant}/ask`, body), { params: Promise.resolve({ tenant }) });
const find = (rules: WikiRule[], name: string) => rules.find((r) => r.id.endsWith(`/${name}`));
const policies = (rules: WikiRule[]) => new Set(rules.map((r) => r.policy));

const ENV_KEYS = ["AUTH_ALLOWLIST", "DEMO_MODE"] as const;
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
beforeEach(() => {
  process.env.AUTH_ALLOWLIST = ADA;
  delete process.env.DEMO_MODE;
  vi.mocked(getProvider).mockClear();
  signedInAs(ADA);
});
afterAll(() => {
  for (const k of ENV_KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
});

describe("what the list holds", () => {
  it("Halden: 39 rules in force under 9 policies, two answers from a person among them, and Brand voice has none", async () => {
    const rules = await read("halden-goods");
    expect(rules).toHaveLength(39);
    expect(policies(rules).size).toBe(9);
    expect(rules.find((r) => r.policy === "Gift cards")?.quote).toBe("Gift cards can not be redeemed for cash.");
    expect(policies(rules)).not.toContain("Brand voice");
  });
  it("Brightwater: 25 rules under 7 policies, one still to be checked", async () => {
    const rules = await read("brightwater-labs");
    expect(rules).toHaveLength(25);
    expect(policies(rules).size).toBe(7);
    expect(rules.filter((r) => r.needs_review).map((r) => r.id)).toEqual(["brightwater-labs/clauses/work-from-abroad@v1"]);
  });
  it("each rule has a title, policy, plain words, exact quote and start date", async () => {
    for (const tenant of TENANTS) {
      const pages = (await readIndex(tenant)).pages;
      for (const r of await read(tenant)) {
        const page = pages.find((p) => p.id === r.id)!;
        expect(r.quote, r.id).toBe(page.quote);
        expect(r.title, r.id).toBeTruthy();
        expect(r.policy, r.id).toBeTruthy();
        expect(r.summary, r.id).toBeTruthy();
        expect(r.effective_from, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(r.in_force, r.id).toBe(true);
        const texts = await Promise.all(r.sources.map((s) => sourceText(path.join(ROOT, s.path))));
        expect(texts.some((t) => t.includes(normalize(r.quote))), r.id).toBe(true);
      }
    }
  });
  it("holds the longest title whole", async () => {
    expect((await read("halden-goods")).map((r) => r.title)).toContain("Return window for orders delivered before March 1, 2026");
  });
});

describe("the topics that tie rules together", () => {
  it("names each topic that lists a rule, and only those", async () => {
    const rules = await read("halden-goods");
    const money = [{ id: "halden-goods/topics/refunds", title: "Getting money back" }];
    for (const name of ["returns-window@v2", "returns-window-transition@v1", "return-conditions@v1", "return-exclusions@v1", "return-shipping-fee@v1", "damaged-or-wrong-items@v1", "refund-timing-answer@v1"]) {
      expect(find(rules, name)?.topics, name).toEqual(money);
    }
    expect(find(rules, "data-collected@v1")?.topics).toEqual([]);
    expect(rules.filter((r) => r.topics.length)).toHaveLength(7);
  });
  it("Brightwater's remote work topic, and no topic from another company", async () => {
    const rules = await read("brightwater-labs");
    const tied = rules.filter((r) => r.topics.length);
    expect(tied.length).toBeGreaterThan(0);
    for (const r of tied) expect(r.topics.map((t) => t.title), r.id).toEqual(["Remote work"]);
    expect(rules.flatMap((r) => r.topics).every((t) => t.id.startsWith("brightwater-labs/"))).toBe(true);
  });
});

describe("only what is in force today", () => {
  it("lists the version in force and not the one it replaced", async () => {
    const rules = await read("halden-goods");
    expect(find(rules, "returns-window@v2")?.id).toBe("halden-goods/clauses/returns-window@v2");
    expect(find(rules, "returns-window@v1")).toBeUndefined();
    expect(rules.every((r) => r.in_force && r.effective_to === null)).toBe(true);
  });
  it("says a rule changed when an earlier version exists", async () => {
    const rules = await read("halden-goods");
    expect(find(rules, "returns-window@v2")?.changed).toBe(true);
    expect(find(rules, "data-collected@v1")?.changed).toBe(false);
    // Every version-2 rule changed; every rule with no earlier version did not.
    const pages = (await readIndex("halden-goods")).pages;
    for (const r of rules) expect(r.changed, r.id).toBe(pages.some((p) => p.type === "clause" && p.id !== r.id && p.id.split("@")[0] === r.id.split("@")[0] && p.version! < r.version));
  });
  it("says when sources disagree, from either side", async () => {
    const rules = await read("halden-goods");
    for (const name of ["refund-timing-terms@v1", "refund-timing-shipping@v1"]) {
      expect(find(rules, name)?.conflict, name).toBe("Refund timing: 10 business days vs 5 days");
    }
    expect(find(rules, "data-collected@v1")?.conflict).toBeNull();
  });
});

describe("who can read it", () => {
  it("never shows another company's rules", async () => {
    for (const [tenant, other] of [TENANTS, [...TENANTS].reverse()] as [string, string][]) {
      const rules = await read(tenant);
      expect(rules.every((r) => r.id.startsWith(`${tenant}/`))).toBe(true);
      expect(JSON.stringify(rules)).not.toContain(other);
    }
    expect(find(await read("halden-goods"), "work-from-abroad@v1")).toBeUndefined();
  });
  it("an unknown company gets No such knowledge base.", async () => {
    for (const mode of [undefined, "readonly"]) {
      if (mode) process.env.DEMO_MODE = mode;
      for (const tenant of ["nope", "../brightwater-labs"]) {
        const res = await get(tenant);
        expect([res.status, (await res.json()).error], tenant).toEqual([404, "No such knowledge base."]);
      }
    }
  });
  it("needs the same sign-in as asking", async () => {
    for (const [email, status, state] of [[null, 401, "signed_out"], ["eve@example.com", 403, "not_allowed"]] as [string | null, number, string][]) {
      signedInAs(email);
      for (const res of [await get("halden-goods"), await ask("halden-goods", { question: "returns window" })]) {
        expect([res.status, (await res.json()).state]).toEqual([status, state]);
      }
    }
  });
  it("the read-only demo is open to everyone, with the same list", async () => {
    const live = await read("halden-goods");
    process.env.DEMO_MODE = "readonly";
    signedInAs(null);
    expect(await read("halden-goods")).toEqual(live);
  });
  it("never calls a model, and leaves all 25 questions", async () => {
    for (let i = 0; i < 30; i++) await read("halden-goods");
    expect(getProvider).not.toHaveBeenCalled();
    const question = { question: "How long do I have to return something?" };
    for (let i = 0; i < 25; i++) expect((await ask("halden-goods", question)).status).toBe(200);
    expect((await ask("halden-goods", question)).status).toBe(429);
  });
});

describe("the same rule as Ask's", () => {
  for (const tenant of TENANTS) {
    it(`${tenant}: lists exactly the clauses Ask can answer from today`, async () => {
      const live = await clausesInForce({ id: tenant } as AuthorizedTenant);
      expect((await read(tenant)).map((r) => r.id).sort()).toEqual(live.map((p) => p.id).sort());
    });
  }
  it("Storybook's copy leaves out a draft clause whose dates are in range, as the engine does", async () => {
    const pages = fixtures("halden-goods").index.pages;
    const real = pages.find((p) => p.id === "halden-goods/clauses/data-collected@v1")!;
    const draft = { ...real, id: "halden-goods/clauses/draft-rule@v1", status: "draft" };
    const ids = async () => ((await fixtureClient("halden-goods").wiki()) as { data: WikiRule[] }).data.map((r) => r.id);
    pages.push(draft);
    try {
      expect(await ids()).not.toContain(draft.id);
      draft.status = "active";
      expect(await ids()).toContain(draft.id);
    } finally {
      pages.splice(pages.indexOf(draft), 1);
    }
  });
});

describe("Storybook's copy", () => {
  for (const tenant of TENANTS) {
    it(`${tenant}: gives the same list as the route`, async () => {
      expect(await fixtureClient(tenant).wiki()).toEqual({ ok: true, data: await read(tenant) });
    });
  }
  it("empty gives no rules, error fails, loading never answers", async () => {
    expect(await fixtureClient("halden-goods", "empty").wiki()).toEqual({ ok: true, data: [] });
    expect(await fixtureClient("halden-goods", "error").wiki()).toMatchObject({ ok: false, status: 429 });
    const winner = await Promise.race([fixtureClient("halden-goods", "loading").wiki(), new Promise((r) => setTimeout(() => r("pending"), 20))]);
    expect(winner).toBe("pending");
  });
});
