import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real routes against a throwaway repo, with a fake session and the stand-in model.
vi.mock("../../engine/paths.ts", async (original) => {
  const actual = await original<typeof import("../../engine/paths.ts")>();
  const { makeFixture } = await import("../engine/fixture.ts");
  return { ...actual, ROOT: makeFixture() };
});
vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  return { auth: vi.fn(), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
vi.mock("../../engine/models/index.ts", async (original) => {
  const actual = await original<typeof import("../../engine/models/index.ts")>();
  return { ...actual, getProvider: vi.fn(actual.getProvider), getStructuredProvider: vi.fn(actual.getStructuredProvider) };
});
const { ROOT } = await import("../../engine/paths.ts");
const { auth } = await import("../../auth/config.ts");
const { getProvider, getStructuredProvider } = await import("../../engine/models/index.ts");
const { mockProvider } = await import("../../engine/models/mock.ts");
const { clearDedupe } = await import("../../engine/respond.ts");
const { ownFolder } = await import("../../engine/setup-state.ts");
const { startOver } = await import("../../engine/setup.ts");
const { QUESTIONS_PER_USER_PER_DAY } = await import("../../auth/limits.ts");
const documents = await import("../../app/api/[tenant]/documents/route.ts");
const samples = await import("../../app/api/[tenant]/documents/samples/route.ts");
const askRoute = await import("../../app/api/[tenant]/ask/route.ts");
const wiki = await import("../../app/api/[tenant]/wiki/route.ts");
const questions = await import("../../app/api/[tenant]/questions/route.ts");
const runs = await import("../../app/api/[tenant]/eval-runs/route.ts");
const review = await import("../../app/api/[tenant]/review/route.ts");

const ADA = "ada@example.com";
const BO = "bo@example.com";
let ip = 0;
const as = (email: string | null) => vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue(email ? { user: { email } } : null);
const req = (method: string, body?: BodyInit, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/x", { method, body: body ?? null, headers: { "x-forwarded-for": `10.1.${Math.floor(++ip / 250)}.${ip % 250}`, ...headers }, ...(body instanceof ReadableStream ? { duplex: "half" } : {}) } as RequestInit);
const at = (tenant = "mine") => ({ params: Promise.resolve({ tenant }) });
const form = (...files: [name: string, text: string][]) => {
  const f = new FormData();
  for (const [name, text] of files) f.append("files", new File([text], name));
  return f;
};
const lines = async (res: Response) => (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
const add = async (...files: [string, string][]) => lines(await documents.POST(req("POST", form(...files)), at()));
const ask = (question: string, tenant = "mine") => askRoute.POST(req("POST", JSON.stringify({ question })), at(tenant));

/** Every file under a folder, to prove nothing there changed. */
const print = (dir: string) => {
  const h = createHash("sha256");
  if (existsSync(dir)) for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) if (e.isFile()) h.update(path.join(e.parentPath, e.name)).update(readFileSync(path.join(e.parentPath, e.name)));
  return h.digest("hex");
};

beforeEach(async () => {
  vi.stubEnv("AUTH_ALLOWLIST", `${ADA},${BO}`);
  vi.stubEnv("AUTH_REVIEWERS", ADA);
  vi.stubEnv("DEMO_MODE", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("CANON_MOCK", "1");
  vi.mocked(getProvider).mockReset().mockResolvedValue(mockProvider);
  vi.mocked(getStructuredProvider).mockReset().mockResolvedValue(mockProvider);
  clearDedupe();
  for (const who of [ADA, BO]) await startOver(ownFolder(who));
  as(ADA);
});
afterEach(() => vi.unstubAllEnvs());

const DAY_PASS = "A day pass at the gym costs 22 dollars for every visitor.";

describe("a person's own company", () => {
  it("answers from an added document, quoting it word for word", async () => {
    const before = ["raw", "wiki", "review"].map((d) => print(path.join(ROOT, d)));
    const seen = await add(["prices.md", DAY_PASS], ["notes.txt", "x"]);
    expect(seen[0]).toEqual({ refused: [{ name: "notes.txt", reason: "unsupported" }] });
    expect(seen.at(-1)).toMatchObject({ state: "ready", answers: true, documents: [{ name: "prices.md", state: "read", rules: 1 }] });
    const res = await ask("How much does a day pass cost?");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ escalate: false, citations: [{ quote: DAY_PASS }] });
    expect(await (await wiki.GET(req("GET"), at())).json()).toMatchObject([{ quote: DAY_PASS }]);
    expect(await (await questions.GET(req("GET"), at())).json()).toEqual([]);
    expect(await (await runs.GET(req("GET"), at())).json()).toEqual([]);
    expect(["raw", "wiki", "review"].map((d) => print(path.join(ROOT, d)))).toEqual(before);
  });

  it("two people never see each other's documents", async () => {
    await add(["prices.md", DAY_PASS]);
    as(BO);
    expect(await (await documents.GET(req("GET"), at())).json()).toMatchObject({ state: "empty", documents: [] });
    await add(["prices.md", "A day pass at the gym costs 5 dollars for every visitor."]);
    // The same question at the same moment: the gate asks who it is first, so each request gets its own person.
    vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValueOnce({ user: { email: ADA } }).mockResolvedValueOnce({ user: { email: BO } });
    const [ada, bo] = await Promise.all((await Promise.all([ask("How much does a day pass cost?"), ask("How much does a day pass cost?")])).map((r) => r.json()));
    expect(ada.citations[0].quote).toContain("22 dollars");
    expect(bo.citations[0].quote).toContain("5 dollars");
  });

  it("has no address that opens someone else's", async () => {
    await add(["prices.md", DAY_PASS]);
    as(BO);
    for (const guess of [path.basename(ownFolder(ADA)), ADA, "../mine", "MINE", "mine/"]) expect((await documents.GET(req("GET"), at(guess))).status).toBeGreaterThanOrEqual(403);
  });

  it("is closed to someone signed out or off the list", async () => {
    as(null);
    expect((await documents.GET(req("GET"), at())).status).toBe(401);
    as("eve@example.com");
    expect((await documents.POST(req("POST", form(["a.md", DAY_PASS])), at())).status).toBe(403);
  });

  it("is the one finished company in the read-only demo, for everyone, and a visitor can't add or remove anything", async () => {
    await add(["prices.md", DAY_PASS]);
    vi.stubEnv("DEMO_MODE", "readonly");
    const finished = path.resolve(import.meta.dirname, "../../demo/mine");
    cpSync(finished, path.join(ROOT, "demo/mine"), { recursive: true });
    for (const who of [null, ADA]) {
      as(who);
      const setup = await documents.GET(req("GET"), at());
      expect([setup.status, await setup.json()]).toEqual([200, JSON.parse(readFileSync(path.join(finished, "setup.json"), "utf8"))]);
      const rules = await (await wiki.GET(req("GET"), at())).json();
      expect(JSON.stringify(rules)).toContain("$89 a month");
      expect(JSON.stringify(rules)).not.toContain("day pass costs 22 dollars");
      expect((await documents.GET(req("GET"), at("acme"))).status).toBe(403);
    }
    as(null);
    expect((await documents.POST(req("POST", form(["a.md", DAY_PASS])), at())).status).toBe(401);
    expect((await documents.DELETE(req("DELETE"), at())).status).toBe(401);
  });

  it("can't be filled on a hosted copy, and a demo company never can", async () => {
    const state = async (r: Promise<Response>) => [(await r).status, (await (await r).json()).state];
    for (const call of [documents.GET, documents.DELETE]) expect(await state(call(req("GET"), at("acme")))).toEqual([403, "not_your_company"]);
    expect(await state(documents.POST(req("POST", form(["a.md", DAY_PASS])), at("acme")))).toEqual([403, "not_your_company"]);
    vi.stubEnv("VERCEL", "1");
    expect(await state(documents.POST(req("POST", form(["a.md", DAY_PASS])), at()))).toEqual([403, "documents_local_only"]);
  });

  it("doesn't save a review decision yet", async () => {
    const res = await review.POST(req("POST", JSON.stringify({ question: "q", outcome: "close", note: "x" })), at());
    expect([res.status, (await res.json()).state]).toEqual([403, "review_not_yet"]);
    expect((await review.GET(req("GET"), at())).status).toBe(200);
  });
});

describe("asking before there is anything to answer from", () => {
  const stopped = async () => {
    const res = await ask("How much does a day pass cost?");
    return [res.status, await res.json()] as const;
  };
  it("never calls the model or counts the question", async () => {
    for (let i = 0; i <= QUESTIONS_PER_USER_PER_DAY; i++) expect(await stopped()).toMatchObject([409, { state: "no_documents" }]);
    await add(["blank.md", " "]);
    const [, blank] = await stopped();
    expect(blank).toMatchObject({ state: "no_documents", error: expect.stringContaining("found no rules") });
    expect(getProvider).not.toHaveBeenCalled();
  });

  it("says it is still reading, and keeps reading when nobody watches", async () => {
    let go = () => {};
    const held = new Promise<void>((r) => (go = r));
    vi.mocked(getStructuredProvider).mockResolvedValue({ ...mockProvider, structured: async (r) => (await held, mockProvider.structured(r)) });
    const res = await documents.POST(req("POST", form(["prices.md", DAY_PASS])), at());
    expect(res.headers.get("content-type")).toBe("application/x-ndjson");
    await res.body!.cancel();
    expect(await stopped()).toMatchObject([409, { state: "still_reading" }]);
    expect((await documents.POST(req("POST", form(["b.md", DAY_PASS])), at())).status).toBe(409);
    go();
    await vi.waitFor(async () => expect(await (await documents.GET(req("GET"), at())).json()).toMatchObject({ state: "ready", answers: true }));
  });
});

describe("the drop", () => {
  it("stops one over 50 MB while it arrives", async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => void (sent++, c.enqueue(new Uint8Array(1024 * 1024))) });
    const res = await documents.POST(req("POST", endless, { "content-type": "multipart/form-data; boundary=x" }), at());
    expect([res.status, (await res.json()).state]).toEqual([413, "too_big"]);
    expect(sent).toBeLessThan(60);
    expect(existsSync(ownFolder(ADA))).toBe(false);
  });

  it("refuses a form that is broken or has no files", async () => {
    for (const body of ["not a form", form()]) expect((await documents.POST(req("POST", body, typeof body === "string" ? { "content-type": "multipart/form-data; boundary=x" } : {}), at())).status).toBe(400);
  });

  it("reads again with no form, and starts over", async () => {
    await add(["prices.md", DAY_PASS]);
    expect((await lines(await documents.POST(req("POST"), at()))).at(-1)).toMatchObject({ state: "ready" });
    expect(await (await documents.DELETE(req("DELETE"), at())).json()).toMatchObject({ state: "empty" });
    expect(existsSync(ownFolder(ADA))).toBe(false);
  });
});

describe("the sample documents", () => {
  const press = (tenant = "mine") => samples.POST(req("POST"), at(tenant));
  it("come in with one request, and a question about them is answered with a quote", async () => {
    cpSync(path.join(import.meta.dirname, "../../samples"), path.join(ROOT, "samples"), { recursive: true });
    const res = await press();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ state: "ready", answers: true, samples: "2026-12-24", documents: { length: 6 } });
    const answer = await (await ask("I'm certified at another gym. Do I still have to take a belay test?")).json();
    expect(answer.citations[0].quote).toBe("You must pass our belay test before you belay anyone, even if you are certified at another gym.");
    await add(["prices.md", DAY_PASS]);
    expect(await (await press()).json(), "it has documents, so nothing is added").toMatchObject({ documents: { length: 7 } });
  });

  it("are refused as busy, and wherever adding documents is", async () => {
    let go = () => {};
    const held = new Promise<void>((r) => (go = r));
    vi.mocked(getStructuredProvider).mockResolvedValue({ ...mockProvider, structured: async (r) => (await held, mockProvider.structured(r)) });
    const reading = await documents.POST(req("POST", form(["prices.md", DAY_PASS])), at());
    const state = async (r: Promise<Response>) => [(await r).status, (await (await r).json()).state];
    expect(await state(press())).toEqual([409, "busy"]);
    go();
    await reading.text();
    expect(await state(press("acme"))).toEqual([403, "not_your_company"]);
    vi.stubEnv("VERCEL", "1");
    expect(await state(press())).toEqual([403, "documents_local_only"]);
    vi.stubEnv("VERCEL", "");
    as(null);
    expect((await press()).status).toBe(401);
    as("eve@example.com");
    expect((await press()).status).toBe(403);
  });
});
