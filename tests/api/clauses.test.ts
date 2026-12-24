/**
 * One clause for someone checking an answer (docs/specs/s1a-clause-data.md), read
 * through the real route from the real wiki and source files. Only the session is fake.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClauseView, DemoResponses, IndexPage, OpenConflict, TitledAnswer } from "../../lib/kb/types.ts";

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
const { clauseView } = await import("../../lib/kb/clause.ts");
const { fixtureClient } = await import("../../lib/kb/fixtures/index.ts");
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");
const clauseRoute = await import("../../app/api/[tenant]/clauses/[clause]/route.ts");

const ROOT = path.resolve(import.meta.dirname, "../..");
const TENANTS = ["halden-goods", "brightwater-labs"];
const ADA = "ada@example.com";
const NOT_FOUND = { state: "not_found", error: "No such clause for this company." };

const signedInAs = (email: string | null) => vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue(email ? { user: { email } } : null);
let ip = 0;
/** Each request from its own address, so the per-minute limit never gets in the way. */
const request = (url: string, body?: unknown) =>
  new Request(`http://localhost${url}`, {
    headers: { "content-type": "application/json", "x-forwarded-for": `10.8.${Math.floor(++ip / 250)}.${ip % 250}` },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
const get = (tenant: string, clause: string) =>
  clauseRoute.GET(request(`/api/${tenant}/clauses/${encodeURIComponent(clause)}`), { params: Promise.resolve({ tenant, clause }) });
const read = async (tenant: string, clause: string) => {
  const res = await get(tenant, clause);
  expect(res.status, clause).toBe(200);
  return (await res.json()) as ClauseView;
};
const ask = (tenant: string, body: unknown) => askRoute.POST(request(`/api/${tenant}/ask`, body), { params: Promise.resolve({ tenant }) });
const clausesOf = async (tenant: string) => (await readIndex(tenant)).pages.filter((p) => p.type === "clause");
const nameOf = (id: string) => id.split("/").at(-1)!;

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

describe("what a clause says", () => {
  it("is its exact words, title, plain words, dates, source and policy", async () => {
    const c = await read("halden-goods", "returns-window@v2");
    expect(c.quote).toBe("Items may be returned within 14 days of delivery for a refund to your original payment method.");
    expect(c).toMatchObject({
      id: "halden-goods/clauses/returns-window@v2", title: "Return window", version: 2, policy: "Returns",
      effective_from: "2026-03-01", effective_to: null, in_force: true, needs_review: false, conflict: null,
    });
    expect(c.sources).toEqual([{ path: "raw/halden-goods/2026-11-20/returns-policy.md", title: expect.any(String) }]);
    expect(c.sources[0]!.title).not.toContain("raw/");
    // Links in the plain words read as titles.
    expect(c.summary).toContain("follow Return window for orders delivered before March 1, 2026.");
  });

  for (const tenant of TENANTS) {
    it(`${tenant}: every clause's quote, and the one beside it, is word for word in a source it names`, async () => {
      const clauses = await clausesOf(tenant);
      expect(clauses.length).toBeGreaterThan(20);
      for (const page of clauses) {
        const view = await read(tenant, nameOf(page.id));
        expect(view.quote, page.id).toBe(page.quote);
        expect(view.summary, page.id).not.toContain("[[");
        for (const wording of view.other ? [view, view.other] : [view]) {
          const texts = await Promise.all(wording.sources.map((s) => sourceText(path.join(ROOT, s.path))));
          expect(texts.some((t) => t.includes(normalize(wording.quote))), wording.id).toBe(true);
        }
      }
    });
  }

  it("names both documents of a rule that is in two, and gives the longest quote whole", async () => {
    const two = await read("halden-goods", "damaged-or-wrong-items@v1");
    expect(two.sources.map((s) => s.path)).toEqual(["raw/halden-goods/2026-01-15/returns-policy.md", "raw/halden-goods/2026-11-20/returns-policy.md"]);
    expect((await read("halden-goods", "data-collected@v1")).quote).toHaveLength(250);
  });
});

describe("whether it holds, and what to compare it with", () => {
  it("a replaced rule has ended, and comes with the one in force", async () => {
    const old = await read("halden-goods", "returns-window@v1");
    expect(old).toMatchObject({ in_force: false, effective_to: "2026-02-28" });
    expect(old.other).toMatchObject({ id: "halden-goods/clauses/returns-window@v2", relation: "newer", in_force: true });
  });
  it("the rule in force comes with the one before it", async () => {
    expect((await read("halden-goods", "returns-window@v2")).other).toMatchObject({ id: "halden-goods/clauses/returns-window@v1", relation: "older", in_force: false });
  });
  it("a disputed rule names the conflict and comes with the source that disagrees, from either side", async () => {
    const [terms, shipping] = ["refund-timing-terms@v1", "refund-timing-shipping@v1"];
    for (const [one, other] of [[terms, shipping], [shipping, terms]] as [string, string][]) {
      const c = await read("halden-goods", one);
      expect(c.conflict).toBe("Refund timing: 10 business days vs 5 days");
      expect(c.conflict_kind).toBe("contradiction");
      expect(c.other).toMatchObject({ id: `halden-goods/clauses/${other}`, relation: "disagrees" });
    }
  });

  it("never calls a rule in force when its start is unclear", () => {
    const page = { id: "t/clauses/later@v1", type: "clause", tenant: "t", title: "Later", sources: ["raw/t/2026-01-01/p.md"], status: "draft", updated: "2026-01-01", links: [], body: "", summary: "s", quote: "From March 2027, bikes may stay.", version: 1, effective_from: "2026-01-01", effective_to: null } as unknown as IndexPage;
    expect(clauseView([page], [], page.id, "2026-12-24")).toMatchObject({ in_force: false, needs_review: true });
  });

  it("a rule a person still has to check says so, and keeps its Unverified tag", async () => {
    const c = await read("brightwater-labs", "work-from-abroad@v1");
    expect(c.needs_review).toBe(true);
    expect(c.summary).toContain("[Unverified]");
  });
  it("a rule with nothing to compare it with says there is none", async () => {
    expect(await read("halden-goods", "data-collected@v1")).toMatchObject({ other: null, conflict: null, conflict_kind: null });
  });

  // Cases the real wiki doesn't have yet.
  const page = (version: number, from: string, to: string | null): IndexPage => ({
    id: `t/clauses/rule@v${version}`, type: "clause", title: `Rule ${version}`, status: "active", sources: [], links: [], body: "",
    version, effective_from: from, effective_to: to, quote: `Words ${version}.`, summary: "",
  });
  const three = [page(1, "2026-01-01", "2026-01-31"), page(2, "2026-02-01", "2026-02-28"), page(3, "2026-03-01", null)];
  const otherOf = (version: number, today: string, conflicts: OpenConflict[] = []) => {
    const other = clauseView(three, conflicts, `t/clauses/rule@v${version}`, today)!.other;
    return other && [other.version, other.relation];
  };
  it("with three versions, an old one gets the one in force and not the next one", () => {
    expect(otherOf(1, "2026-03-15")).toEqual([3, "newer"]);
    expect(otherOf(2, "2026-03-15")).toEqual([3, "newer"]);
    expect(otherOf(3, "2026-03-15")).toEqual([2, "older"]);
  });
  it("a version that hasn't started yet isn't in force, and gets the one that is", () => {
    expect(clauseView(three, [], "t/clauses/rule@v3", "2026-02-28")).toMatchObject({ in_force: false, other: { version: 2, in_force: true } });
  });
  it("a rule holds through its last day", () => {
    expect(clauseView(three, [], "t/clauses/rule@v2", "2026-02-28")!.in_force).toBe(true);
    expect(clauseView(three, [], "t/clauses/rule@v2", "2026-03-01")!.in_force).toBe(false);
  });
  it("a source that disagrees comes before another version", () => {
    const rival = { ...page(1, "2026-01-01", null), id: "t/clauses/rival@v1" };
    const conflict: OpenConflict = { id: "t/conflicts/c", title: "C", kind: "two-views", between: ["t/clauses/rule@v3", rival.id] };
    expect(clauseView([...three, rival], [conflict], "t/clauses/rule@v3", "2026-03-15")).toMatchObject({ conflict: "C", conflict_kind: "two-views", other: { id: rival.id, relation: "disagrees" } });
  });
});

describe("a clause in two conflicts", () => {
  const rule = (id: string) => ({ id, type: "clause", tenant: "t", title: id, sources: ["raw/t/2026-01-01/p.md"], status: "active", updated: "2026-01-01", links: [], body: "", summary: "s", quote: id, version: 1, effective_from: "2026-01-01", effective_to: null }) as unknown as IndexPage;
  const pages = ["t/clauses/a@v1", "t/clauses/b@v1", "t/clauses/c@v1", "t/clauses/person@v1"].map(rule);
  const settled: OpenConflict = { id: "t/conflicts/1", title: "Settled", kind: "contradiction", between: ["t/clauses/a@v1", "t/clauses/b@v1"], settled_by: "t/clauses/person@v1" };
  const open: OpenConflict = { id: "t/conflicts/2", title: "Not settled", kind: "contradiction", between: ["t/clauses/a@v1", "t/clauses/c@v1"] };

  it("shows the one nobody settled, whichever comes first", () => {
    for (const conflicts of [[settled, open], [open, settled]]) {
      expect(clauseView(pages, conflicts, "t/clauses/a@v1", "2026-03-15")).toMatchObject({ conflict: "Not settled", settled_by: null, other: { id: "t/clauses/c@v1" } });
      expect(clauseView(pages, conflicts, "t/clauses/b@v1", "2026-03-15")).toMatchObject({ conflict: "Settled", settled_by: "t/clauses/person@v1" });
    }
  });
});

describe("who can read it", () => {
  it("another company's clause and one that doesn't exist get the same reply", async () => {
    const tries: [string, string][] = [
      ["halden-goods", "work-from-abroad@v1"], ["brightwater-labs", "returns-window@v2"], ["halden-goods", "nope@v1"],
      ["halden-goods", "../../brightwater-labs/clauses/work-from-abroad@v1"], ["halden-goods", "returns-window"], ["halden-goods", ""],
    ];
    for (const mode of [undefined, "readonly"]) {
      if (mode) process.env.DEMO_MODE = mode;
      for (const [tenant, clause] of tries) {
        const res = await get(tenant, clause);
        expect([res.status, await res.json()], `${tenant} ${clause}`).toEqual([404, NOT_FOUND]);
      }
    }
  });
  it("no reply names the other company", async () => {
    for (const [tenant, other] of [TENANTS, [...TENANTS].reverse()] as [string, string][]) {
      for (const page of await clausesOf(tenant)) expect(JSON.stringify(await read(tenant, nameOf(page.id))), page.id).not.toContain(other);
    }
  });
  it("needs the same sign-in as asking", async () => {
    for (const [email, status, state] of [[null, 401, "signed_out"], ["eve@example.com", 403, "not_allowed"]] as [string | null, number, string][]) {
      signedInAs(email);
      for (const res of [await get("halden-goods", "returns-window@v2"), await ask("halden-goods", { question: "returns window" })]) {
        expect([res.status, (await res.json()).state]).toEqual([status, state]);
      }
    }
  });
  it("the read-only demo is open to everyone, with the same clause", async () => {
    const live = await read("halden-goods", "returns-window@v2");
    process.env.DEMO_MODE = "readonly";
    signedInAs(null);
    expect(await read("halden-goods", "returns-window@v2")).toEqual(live);
  });
  it("never calls a model, and leaves all 25 questions", async () => {
    for (let i = 0; i < 30; i++) await read("halden-goods", "returns-window@v2");
    expect(getProvider).not.toHaveBeenCalled();
    const question = { question: "How long do I have to return something?" };
    for (let i = 0; i < 25; i++) expect((await ask("halden-goods", question)).status).toBe(200);
    expect((await ask("halden-goods", question)).status).toBe(429);
  });
});

describe("the titles that come with an answer", () => {
  const expectTitles = async (tenant: string, a: TitledAnswer) => {
    const titles = new Map((await clausesOf(tenant)).map((p) => [p.id, p.title]));
    // A settled conflict also names the documents that still disagree, which the answer doesn't quote.
    const named = [...new Set([...a.citations.map((c) => c.clause_id), ...a.conflicts.flatMap((c) => (c.settled_by ? c.between : []))])];
    expect(a.clause_titles, a.question).toEqual(Object.fromEntries(named.map((id) => [id, titles.get(id)])));
    expect(Object.values(a.clause_titles!).every(Boolean), a.question).toBe(true);
  };

  it("a live answer names every clause it quotes or says disagrees", async () => {
    process.env.AUTH_ALLOWLIST = "titles@example.com";
    signedInAs("titles@example.com");
    const a = (await (await ask("halden-goods", { question: "How long do I have to return something?" })).json()) as TitledAnswer;
    expect(a.citations.length).toBeGreaterThan(0);
    await expectTitles("halden-goods", a);
  });
  it("every recorded answer in the demo does too", async () => {
    process.env.DEMO_MODE = "readonly";
    signedInAs(null);
    const { entries } = JSON.parse(readFileSync(path.join(ROOT, "demo/responses.json"), "utf8")) as DemoResponses;
    for (const { tenant, question, as_of } of entries) await expectTitles(tenant, (await (await ask(tenant, { question, as_of })).json()) as TitledAnswer);
  });
});

describe("Storybook's copy", () => {
  for (const tenant of TENANTS) {
    it(`${tenant}: gives the same clause as the route, every time`, async () => {
      for (const page of await clausesOf(tenant)) {
        expect(await fixtureClient(tenant).clause(nameOf(page.id)), page.id).toEqual({ ok: true, data: await read(tenant, nameOf(page.id)) });
      }
      expect(await fixtureClient(tenant).clause("nope@v1")).toEqual({ ok: false, status: 404, ...NOT_FOUND });
    });
  }
});
