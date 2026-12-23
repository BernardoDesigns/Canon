import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// The real route files, run against a throwaway fixture repo (tenants "acme" and "other")
// with a fake session. Everything else is real: the gate, lib/kb, the responder in mock mode.
vi.mock("../../engine/paths.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/paths.ts")>();
  const { makeFixture } = await import("../engine/fixture.ts");
  const run = (tenant: string, started: string) => JSON.stringify({ tenant, provider: "mock", model: "mock", mode: "single", started, finished: started, summary: { total: 1, passed: 1, pass_rate: 1, leak_test: "pass", grounding_failures: 0, escalations: 0, by_tag: {}, input_tokens: 0, output_tokens: 0, cost_usd: 0 }, results: [{ id: `${tenant}-01` }, ...(started < "2026-11-03" ? [{ id: "acme-live", question: "How long do I have to return something?", pass: true }] : [])] });
  const answer = (tenant: string, question: string, clause: string | null) => ({
    tenant, question, as_of: "2026-11-22", answer: clause ? "Recorded answer." : null,
    citations: clause ? [{ clause_id: clause, quote: "Returns are accepted within 14 days of delivery.", source: `raw/${tenant}/2026-06-01/policy.md`, sources: [`raw/${tenant}/2026-06-01/policy.md`], effective_from: "2026-06-01" }] : [],
    conflicts: clause === "acme/clauses/return-window@v2" ? [{ id: "acme/conflicts/k", title: "K", between: [clause, "acme/clauses/other@v1"] }] : [],
    confidence: clause ? "high" : "low", escalate: !clause, escalate_reason: clause ? null : "Nothing covers this.", policy_age_days: clause ? 174 : null,
    grounding: { passed: true, attempts: 1, problems: [] }, usage: { input_tokens: 900, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, cost_usd: 0.004, batch: false },
    provider: "anthropic", model: "claude-sonnet-5-5", context_ids: clause ? [clause] : [],
  });
  const entry = (tenant: string, question: string, clause: string | null) => ({ tenant, question, as_of: "2026-11-22", recorded_at: "2026-11-22T22:52:23.362Z", answer: answer(tenant, question, clause) });
  const demo = JSON.stringify({ built: "2026-11-22T23:00:00.000Z", from: [], entries: [
    entry("acme", "How long do I have to return something?", "acme/clauses/return-window@v2"),
    entry("acme", "Do you price match?", null),
    entry("other", "What is the other policy?", "other/clauses/x@v1"),
  ] });
  const QUESTION = "How long do I have to return something?";
  const live = (day: string, pass: boolean) => JSON.stringify({
    ...JSON.parse(run("acme", `${day}T00:00:00.000Z`)), provider: "anthropic", model: "m",
    results: [{ id: "acme-live", question: QUESTION, as_of: "2026-11-22", tags: [], expected: "answer", pass, failures: pass ? [] : ["x"], answer: answer("acme", QUESTION, pass ? "acme/clauses/return-window@v2" : null) }],
  });
  const root = makeFixture({
    "demo/responses.json": demo,
    "evals/acme/runs/2026-11-01T00-00-00-000Z-mock.json": run("acme", "2026-11-01T00:00:00.000Z"),
    "evals/acme/runs/2026-11-20T00-00-00-000Z-mock.json": run("acme", "2026-11-20T00:00:00.000Z"),
    "evals/acme/questions.yaml": `tenant: acme\ndefault_as_of: 2026-11-22\nquestions:\n  - id: acme-live\n    question: ${QUESTION}\n    tags: []\n    expect:\n      outcome: answer\n      cites:\n        - source: raw/acme/2026-06-01/policy.md\n          quote: "Returns are accepted within 14 days of delivery."\n`,
    "evals/acme/runs/2026-11-02T00-00-00-000Z-anthropic.json": live("2026-11-02", false),
    "evals/acme/runs/2026-11-03T00-00-00-000Z-anthropic.json": live("2026-11-03", true),
    "evals/other/runs/2026-11-21T00-00-00-000Z-mock.json": run("other", "2026-11-21T00:00:00.000Z"),
  });
  return { ...actual, ROOT: root, RAW_DIR: path.join(root, "raw"), WIKI_DIR: path.join(root, "wiki"), REVIEW_DIR: path.join(root, "review"), EVALS_DIR: path.join(root, "evals"), CACHE_DIR: path.join(root, ".canon-cache"), rel: (abs: string, r = root) => actual.rel(abs, r) };
});
vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  return { auth: vi.fn(), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
vi.mock("../../engine/models/index.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/models/index.ts")>();
  return { ...actual, getProvider: vi.fn(actual.getProvider) };
});

const { ROOT } = await import("../../engine/paths.ts");
const { auth } = await import("../../auth/config.ts");
const { getProvider } = await import("../../engine/models/index.ts");
const { clearDedupe } = await import("../../engine/respond.ts");
const { assertTenant } = await import("../../engine/tenants.ts");
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");
const reviewRoute = await import("../../app/api/[tenant]/review/route.ts");
const runsRoute = await import("../../app/api/[tenant]/eval-runs/route.ts");
const runRoute = await import("../../app/api/[tenant]/eval-runs/[run]/route.ts");
const kb = await import("../../lib/kb/server.ts");

const ADA = "ada@example.com"; // allowlisted reviewer
const BO = "bo@example.com"; // allowlisted, not a reviewer
let ip = 0;
const signedInAs = (email: string | null) => vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue(email ? { user: { email } } : null);
const post = (url: string, body: unknown) =>
  new Request(`http://localhost${url}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ip % 250}` }, body: typeof body === "string" ? body : JSON.stringify(body) });
const get = (url: string) => new Request(`http://localhost${url}`, { headers: { "x-forwarded-for": `10.0.1.${++ip % 250}` } });
const params = <P extends object>(p: P) => ({ params: Promise.resolve(p) });

/** Fingerprint of every file under a folder, to prove a request changed nothing there. */
function fingerprint(dir: string): string {
  const h = createHash("sha256");
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const abs = path.join(d, name);
      if (statSync(abs).isDirectory()) walk(abs);
      else h.update(abs).update(readFileSync(abs));
    }
  };
  walk(dir);
  return h.digest("hex");
}

const ENV_KEYS = ["AUTH_ALLOWLIST", "AUTH_REVIEWERS", "VERCEL", "DEMO_MODE"] as const;
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
beforeAll(() => { process.env.AUTH_ALLOWLIST = `${ADA},${BO}`; process.env.AUTH_REVIEWERS = ADA; });
afterAll(() => { for (const k of ENV_KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; });
beforeEach(() => { delete process.env.VERCEL; delete process.env.DEMO_MODE; clearDedupe(); vi.mocked(getProvider).mockClear(); signedInAs(ADA); });

describe("every route sits behind the gate", () => {
  const calls = () => [
    askRoute.POST(post("/api/acme/ask", { question: "returns window" }), params({ tenant: "acme" })),
    askRoute.GET(get("/api/acme/ask"), params({ tenant: "acme" })),
    reviewRoute.POST(post("/api/acme/review", { target: "acme/clauses/return-window@v2", decision: "approve" }), params({ tenant: "acme" })),
    reviewRoute.GET(get("/api/acme/review"), params({ tenant: "acme" })),
    runsRoute.GET(get("/api/acme/eval-runs"), params({ tenant: "acme" })),
    runRoute.GET(get("/api/acme/eval-runs/x"), params({ tenant: "acme", run: "x" })),
  ];
  it("signed out: 401 on all of them, and no model provider is ever created", async () => {
    signedInAs(null);
    const before = fingerprint(ROOT);
    for (const res of await Promise.all(calls())) {
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ state: "signed_out" });
    }
    expect(getProvider).not.toHaveBeenCalled();
    expect(fingerprint(ROOT)).toBe(before); // nothing written anywhere, review/ included
  });
  it("not on the allowlist: 403 on all of them, no model provider", async () => {
    signedInAs("eve@example.com");
    for (const res of await Promise.all(calls())) expect(res.status).toBe(403);
    expect(getProvider).not.toHaveBeenCalled();
  });
  it("unknown tenant: 404", async () => {
    const res = await askRoute.POST(post("/api/nope/ask", { question: "q" }), params({ tenant: "nope" }));
    expect(res.status).toBe(404);
  });
});

describe("POST /api/[tenant]/ask", () => {
  it("answers from the route's tenant through the responder", async () => {
    const res = await askRoute.POST(post("/api/acme/ask", { question: "What is the returns window?", as_of: "2026-11-22", tenant: "other" }), params({ tenant: "acme" }));
    expect(res.status).toBe(200);
    const a = await res.json();
    expect(a).toMatchObject({ tenant: "acme", as_of: "2026-11-22", escalate: false, provider: "mock" });
    expect(a.citations[0]).toMatchObject({ clause_id: "acme/clauses/return-window@v2", source: "raw/acme/2026-06-01/policy.md" });
    expect(getProvider).toHaveBeenCalledTimes(1);
  });
  it("as-of dates pick the clause version in force", async () => {
    const a = await (await askRoute.POST(post("/api/acme/ask", { question: "What is the returns window?", as_of: "2026-03-01" }), params({ tenant: "acme" }))).json();
    expect(a.citations[0].clause_id).toBe("acme/clauses/return-window@v1");
  });
  it("rejects bad input with 400 and never reaches the model", async () => {
    for (const body of ["not json", {}, { question: "  " }, { question: 42 }, { question: "x".repeat(1001) }, { question: "q", as_of: "22/11/2026" }, [1, 2]]) {
      const res = await askRoute.POST(post("/api/acme/ask", body), params({ tenant: "acme" }));
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect((await res.json()).state).toBe("bad_request");
    }
    expect(getProvider).not.toHaveBeenCalled();
  });
});

describe("POST /api/[tenant]/ask, when the model's reply can't be read", () => {
  it("is a clear error that isn't cached, doesn't use a question, and logs no question", async () => {
    signedInAs("retry@example.com");
    process.env.AUTH_ALLOWLIST = `${ADA},${BO},retry@example.com`;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const ask = () => askRoute.POST(post("/api/acme/ask", { question: "returns window", as_of: "2026-11-22" }), params({ tenant: "acme" }));
      const unreadable = { name: "mock", complete: async () => ({ draft: null, unreadable: "Unreadable.", usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, batch: false }), completeMany: async () => [] };
      for (let i = 0; i < 30; i++) {
        vi.mocked(getProvider).mockResolvedValueOnce(unreadable);
        const res = await ask();
        expect([res.status, await res.json()]).toEqual([502, { state: "server_error", error: "Canon couldn't answer this question." }]);
      }
      expect(log.mock.calls[0]).toEqual(["Ask failed (acme): FailedAttemptError: Unreadable."]);
      expect(getProvider).toHaveBeenCalledTimes(30); // a new attempt every time
      for (let i = 0; i < 25; i++) expect((await ask()).status).toBe(200);
      expect((await ask()).status).toBe(429);
    } finally {
      log.mockRestore();
      process.env.AUTH_ALLOWLIST = `${ADA},${BO}`;
    }
  });
});

describe("GET /api/[tenant]/ask, outside demo mode", () => {
  it("is empty, and never counts toward the daily question cap or reaches a model", async () => {
    signedInAs("counter@example.com");
    process.env.AUTH_ALLOWLIST = `${ADA},${BO},counter@example.com`;
    try {
      for (let i = 0; i < 30; i++) {
        const res = await askRoute.GET(get("/api/acme/ask"), params({ tenant: "acme" }));
        expect([res.status, await res.json()]).toEqual([200, []]);
      }
      expect(getProvider).not.toHaveBeenCalled();
      // All 25 questions are still there after 30 lists.
      for (let i = 0; i < 25; i++) expect((await askRoute.POST(post("/api/acme/ask", { question: "returns window" }), params({ tenant: "acme" }))).status).toBe(200);
      expect((await askRoute.POST(post("/api/acme/ask", { question: "returns window" }), params({ tenant: "acme" }))).status).toBe(429);
    } finally {
      process.env.AUTH_ALLOWLIST = `${ADA},${BO}`;
    }
  });
});

describe("/api/[tenant]/review", () => {
  const decisions = () => path.join(ROOT, "review", "acme", "decisions.jsonl");
  const lines = () => (existsSync(decisions()) ? readFileSync(decisions(), "utf8").split("\n").filter(Boolean) : []);

  it("appends one line per decision, never touches wiki/ or raw/, and takes the reviewer from the session", async () => {
    const wiki = fingerprint(path.join(ROOT, "wiki"));
    const raw = fingerprint(path.join(ROOT, "raw"));
    const start = lines();
    const r1 = await reviewRoute.POST(post("/api/acme/review", { target: "acme/clauses/return-window@v2", decision: "approve", note: "Matches the June drop.", reviewer: "mallory@example.com" }), params({ tenant: "acme" }));
    expect(r1.status).toBe(201);
    expect(await r1.json()).toMatchObject({ reviewer: ADA, target: "acme/clauses/return-window@v2", decision: "approve", note: "Matches the June drop.", override: null });
    const r2 = await reviewRoute.POST(post("/api/acme/review", { target: "acme/clauses/return-window@v1", decision: "override", override: "Thirty days, from delivery." }), params({ tenant: "acme" }));
    expect(r2.status).toBe(201);
    const after = lines();
    expect(after.slice(0, start.length)).toEqual(start); // earlier lines untouched
    expect(after).toHaveLength(start.length + 2);
    expect(JSON.parse(after.at(-1)!)).toMatchObject({ decision: "override", override: "Thirty days, from delivery.", reviewer: ADA });
    expect(fingerprint(path.join(ROOT, "wiki"))).toBe(wiki);
    expect(fingerprint(path.join(ROOT, "raw"))).toBe(raw);
  });
  it("GET lists the decisions, oldest first", async () => {
    const res = await reviewRoute.GET(get("/api/acme/review"), params({ tenant: "acme" }));
    const list = await res.json();
    expect(list.length).toBe(lines().length);
    expect(list.every((d: { reviewer: string }) => d.reviewer === ADA)).toBe(true);
  });
  it("refuses a target in another tenant or not in the wiki, and writes nothing", async () => {
    const start = lines();
    for (const target of ["other/clauses/anything@v1", "acme/clauses/nope@v1", "../other/policies/returns"]) {
      const res = await reviewRoute.POST(post("/api/acme/review", { target, decision: "reject" }), params({ tenant: "acme" }));
      expect(res.status, target).toBe(404);
    }
    expect(lines()).toEqual(start);
    expect(existsSync(path.join(ROOT, "review", "other", "decisions.jsonl"))).toBe(false);
  });
  it("validates the decision", async () => {
    for (const body of [{ target: "acme/clauses/return-window@v2" }, { target: "acme/clauses/return-window@v2", decision: "maybe" }, { target: "acme/clauses/return-window@v2", decision: "override" }, { target: "acme/clauses/return-window@v2", decision: "approve", override: "text" }, { decision: "approve" }]) {
      expect((await reviewRoute.POST(post("/api/acme/review", body), params({ tenant: "acme" }))).status, JSON.stringify(body)).toBe(400);
    }
  });
  it("review requests don't count toward the daily question cap", async () => {
    signedInAs("ada@example.com");
    // 30 GETs from one user: more than the 25-question cap, none limited.
    for (let i = 0; i < 30; i++) expect((await reviewRoute.GET(get("/api/acme/review"), params({ tenant: "acme" }))).status).toBe(200);
  });
});

describe("/api/[tenant]/eval-runs", () => {
  it("lists only this tenant's runs, newest first, without per-question results", async () => {
    const list = await (await runsRoute.GET(get("/api/acme/eval-runs"), params({ tenant: "acme" }))).json();
    expect(list.map((r: { id: string }) => r.id)).toEqual(["2026-11-20T00-00-00-000Z-mock", "2026-11-03T00-00-00-000Z-anthropic", "2026-11-02T00-00-00-000Z-anthropic", "2026-11-01T00-00-00-000Z-mock"]);
    expect(list.every((r: { tenant: string; results?: unknown }) => r.tenant === "acme" && r.results === undefined)).toBe(true);
  });
  it("returns one run in full", async () => {
    const res = await runRoute.GET(get("/api/acme/eval-runs/x"), params({ tenant: "acme", run: "2026-11-20T00-00-00-000Z-mock" }));
    expect(res.status).toBe(200);
    expect((await res.json()).results).toEqual([{ id: "acme-01" }]);
  });
  it("a live run comes with the rule each question needed, and only live runs count as earlier ones", async () => {
    const res = await runRoute.GET(get("/api/acme/eval-runs/x"), params({ tenant: "acme", run: "2026-11-03T00-00-00-000Z-anthropic" }));
    const { results, clause_titles } = await res.json();
    expect(results[0].trace).toEqual({
      needs: [{ id: "acme/clauses/return-window@v2", title: "Return window", quote: "Returns are accepted within 14 days of delivery.", in_force: true, found: true, quoted: true }],
      needs_all: false, changed: false, earlier: [false],
    });
    expect(clause_titles).toEqual({ "acme/clauses/return-window@v2": "Return window" });
  });
  it("can't reach another tenant's run or walk out of the folder", async () => {
    for (const run of ["2026-11-21T00-00-00-000Z-mock", "../../other/runs/2026-11-21T00-00-00-000Z-mock", "..%2F..%2Fother", "nope"]) {
      const res = await runRoute.GET(get(`/api/acme/eval-runs/${run}`), params({ tenant: "acme", run }));
      expect(res.status, run).toBe(404);
    }
  });
});

describe("lib/kb", () => {
  it("only accepts a tenant that passed the gate (checked by tsc)", () => {
    const plain = assertTenant("acme");
    // @ts-expect-error a plain Tenant is not an AuthorizedTenant
    const call = () => kb.getPage(plain, "acme/clauses/return-window@v2");
    expect(typeof call).toBe("function");
  });
  it("getPage never returns another tenant's page", async () => {
    const acme = assertTenant("acme") as unknown as Parameters<typeof kb.getPage>[0];
    expect(await kb.getPage(acme, "acme/clauses/return-window@v2")).toMatchObject({ type: "clause" });
    expect(await kb.getPage(acme, "other/sources/anything")).toBeNull();
  });
  it("clausesInForce follows the as-of date", async () => {
    const acme = assertTenant("acme") as unknown as Parameters<typeof kb.getPage>[0];
    expect((await kb.clausesInForce(acme, "2026-03-01")).map((p) => p.id)).toEqual(["acme/clauses/return-window@v1"]);
    expect((await kb.clausesInForce(acme, "2026-11-22")).map((p) => p.id)).toEqual(["acme/clauses/return-window@v2"]);
  });
  it("reading the index never writes index.md", async () => {
    const acme = assertTenant("acme") as unknown as Parameters<typeof kb.getPage>[0];
    const wiki = fingerprint(path.join(ROOT, "wiki"));
    await kb.getIndex(acme);
    expect(fingerprint(path.join(ROOT, "wiki"))).toBe(wiki);
  });
});

describe("review writes are owner-only (AUTH_REVIEWERS) and local-only", () => {
  const decisions = () => path.join(ROOT, "review", "acme", "decisions.jsonl");
  const count = () => (existsSync(decisions()) ? readFileSync(decisions(), "utf8").split("\n").filter(Boolean).length : 0);
  const write = () => reviewRoute.POST(post("/api/acme/review", { target: "acme/clauses/return-window@v2", decision: "approve" }), params({ tenant: "acme" }));

  it("allowlisted but not a reviewer: 403 not_reviewer, nothing written", async () => {
    signedInAs(BO);
    const before = count();
    const res = await write();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ state: "not_reviewer" });
    expect(count()).toBe(before);
  });
  it("AUTH_REVIEWERS empty: nobody can write, the owner included", async () => {
    process.env.AUTH_REVIEWERS = "";
    try {
      const before = count();
      expect(await (await write()).json()).toMatchObject({ state: "not_reviewer" });
      expect(count()).toBe(before);
    } finally {
      process.env.AUTH_REVIEWERS = ADA;
    }
  });
  it("on a hosted deployment: 403 'review is local-only in v1' even for the owner, nothing written", async () => {
    process.env.VERCEL = "1";
    const before = count();
    const res = await write();
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.state).toBe("review_local_only");
    expect(body.error).toMatch(/Review is local-only in v1/);
    expect(count()).toBe(before);
  });
  it("reading decisions stays open to allowlisted users, locally and hosted", async () => {
    signedInAs(BO);
    expect((await reviewRoute.GET(get("/api/acme/review"), params({ tenant: "acme" }))).status).toBe(200);
    process.env.VERCEL = "1";
    expect((await reviewRoute.GET(get("/api/acme/review"), params({ tenant: "acme" }))).status).toBe(200);
  });
  it("the owner on a local copy can write", async () => {
    const before = count();
    expect((await write()).status).toBe(201);
    expect(count()).toBe(before + 1);
  });
});

describe("DEMO_MODE=readonly", () => {
  beforeEach(() => { process.env.DEMO_MODE = "readonly"; signedInAs(null); });
  const ask = (tenant: string, body: unknown) => askRoute.POST(post(`/api/${tenant}/ask`, body), params({ tenant }));

  it("replays a recorded answer to a signed-out visitor, with no model provider and no network", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => { throw new Error("no network in demo mode"); });
    try {
      const before = fingerprint(ROOT);
      const res = await ask("acme", { question: "how long do I have to return something" });
      expect(res.status).toBe(200);
      const a = await res.json();
      expect(a).toMatchObject({ tenant: "acme", escalate: false, provider: "anthropic", replay: { replayed: true, recorded_at: "2026-11-22T22:52:23.362Z" } });
      expect(a.citations[0].clause_id).toBe("acme/clauses/return-window@v2");
      expect(getProvider).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(fingerprint(ROOT)).toBe(before);
    } finally {
      fetchSpy.mockRestore();
    }
  });
  it("lists this company's recorded questions to a signed-out visitor, and only this company's", async () => {
    const before = fingerprint(ROOT);
    const list = async (tenant: string) => {
      const res = await askRoute.GET(get(`/api/${tenant}/ask`), params({ tenant }));
      return [res.status, await res.json()];
    };
    const at = { as_of: "2026-11-22", recorded_at: "2026-11-22T22:52:23.362Z" };
    expect(await list("acme")).toEqual([200, [
      { question: "How long do I have to return something?", ...at, escalate: false, conflicts: 1 },
      { question: "Do you price match?", ...at, escalate: true, conflicts: 0 },
    ]]);
    expect(await list("other")).toEqual([200, [{ question: "What is the other policy?", ...at, escalate: false, conflicts: 0 }]]);
    expect((await list("nope"))[0]).toBe(404);
    expect(getProvider).not.toHaveBeenCalled();
    expect(fingerprint(ROOT)).toBe(before);
  });
  it("every listed question replays its own recorded answer", async () => {
    for (const q of await (await askRoute.GET(get("/api/acme/ask"), params({ tenant: "acme" }))).json()) {
      expect(await (await ask("acme", { question: q.question, as_of: q.as_of })).json()).toMatchObject({ question: q.question, as_of: q.as_of, escalate: q.escalate, replay: { replayed: true, recorded_at: q.recorded_at } });
    }
  });
  it("the list is rate limited per address like every other route", async () => {
    const one = () => askRoute.GET(new Request("http://localhost/api/acme/ask", { headers: { "x-forwarded-for": "203.0.113.9" } }), params({ tenant: "acme" }));
    for (let i = 0; i < 20; i++) await one();
    expect((await one()).status).toBe(429);
  });
  it("a question outside the replay set gets a friendly escalation with suggestions", async () => {
    const a = await (await ask("acme", { question: "Can I pay with crypto?" })).json();
    expect(a).toMatchObject({ escalate: true, answer: null, provider: "replay", replay: { replayed: false } });
    expect(a.escalate_reason).toMatch(/replays recorded answers only/);
    expect(a.replay.suggestions).toEqual(["How long do I have to return something?"]); // escalated entries aren't suggested
    expect(getProvider).not.toHaveBeenCalled();
  });
  it("never replays another tenant's answer, or an answer recorded for a different as-of date", async () => {
    expect((await (await ask("acme", { question: "What is the other policy?" })).json()).replay.replayed).toBe(false);
    expect((await (await ask("acme", { question: "How long do I have to return something?", as_of: "2026-03-01" })).json()).replay.replayed).toBe(false);
  });
  it("still validates input and the tenant", async () => {
    expect((await ask("acme", { question: "" })).status).toBe(400);
    expect((await ask("nope", { question: "q" })).status).toBe(404);
  });
  it("refuses review writes, even from the owner", async () => {
    signedInAs(ADA);
    const res = await reviewRoute.POST(post("/api/acme/review", { target: "acme/clauses/return-window@v2", decision: "approve" }), params({ tenant: "acme" }));
    expect(res.status).toBe(403);
    expect((await res.json()).state).toBe("demo_readonly");
  });
  it("eval runs are public; review decisions still need sign-in", async () => {
    const runs = await runsRoute.GET(get("/api/acme/eval-runs"), params({ tenant: "acme" }));
    expect(runs.status).toBe(200);
    expect((await runs.json()).every((r: { tenant: string }) => r.tenant === "acme")).toBe(true);
    expect((await runRoute.GET(get("/api/acme/eval-runs/x"), params({ tenant: "acme", run: "2026-11-20T00-00-00-000Z-mock" }))).status).toBe(200);
    expect((await reviewRoute.GET(get("/api/acme/review"), params({ tenant: "acme" }))).status).toBe(401);
  });
});

