/**
 * Decisions on open questions (docs/specs/s6b-save-decisions.md), through the real route and the real questions, written to
 * a throwaway folder. Only the session is fake. Nothing is ever written to the repo's own review/.
 */
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { QuestionDecision } from "../../lib/kb/types.ts";

vi.mock("../../auth/config.ts", async () => {
  const { memoryStore } = await import("../../auth/store.ts");
  return { auth: vi.fn(), store: memoryStore(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() };
});
vi.mock("../../engine/paths.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../engine/paths.ts")>();
  const root = mkdtempSync(path.join(tmpdir(), "canon-decisions-"));
  for (const dir of ["config", "wiki", "raw"]) cpSync(path.join(actual.ROOT, dir), path.join(root, dir), { recursive: true });
  return { ...actual, ROOT: root, RAW_DIR: path.join(root, "raw"), WIKI_DIR: path.join(root, "wiki"), REVIEW_DIR: path.join(root, "review") };
});

const { ROOT } = await import("../../engine/paths.ts");
const { auth } = await import("../../auth/config.ts");
const { fixtureClient, fixtures } = await import("../../lib/kb/fixtures/index.ts");
const { MAX_OVERRIDE_CHARS } = await import("../../lib/kb/validate.ts");
const route = await import("../../app/api/[tenant]/review/route.ts");

const ADA = "ada@example.com";
const HALDEN = "halden-goods";
const [TERMS, SHIPPING] = fixtures(HALDEN).questions.find((q) => q.id === "refund-timing")!.sources.map((s) => s.path) as [string, string];
const file = path.join(ROOT, "review", HALDEN, "decisions.jsonl");
const lines = () => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : []);
let ip = 0;
const post = (body: unknown, tenant = HALDEN) =>
  route.POST(new Request(`http://localhost/api/${tenant}/review`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.9.0.${++ip % 250}` }, body: JSON.stringify(body) }), { params: Promise.resolve({ tenant }) });

const ENV_KEYS = ["AUTH_ALLOWLIST", "AUTH_REVIEWERS", "DEMO_MODE", "VERCEL"] as const;
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
beforeEach(() => {
  process.env.AUTH_ALLOWLIST = process.env.AUTH_REVIEWERS = ADA;
  delete process.env.DEMO_MODE;
  delete process.env.VERCEL;
  vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue({ user: { email: ADA } });
});
afterAll(() => {
  rmSync(ROOT, { recursive: true, force: true });
  for (const k of ENV_KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
});

describe("settling a question", () => {
  it("adds one line for each outcome, with earlier lines untouched and nothing else written", async () => {
    const bodies = [
      { question: "refund-timing", outcome: "source", source: TERMS, note: "It is the contract." },
      { question: "refund-timing", outcome: "answer", answer: "Refunds take 7 days." },
      { question: "gift-cards", outcome: "close", note: "Halden doesn't sell them.", reviewer: "mallory@example.com" },
    ];
    for (const body of bodies) {
      const before = lines();
      const res = await post(body);
      expect(res.status).toBe(201);
      const kept = (await res.json()) as QuestionDecision;
      expect(kept).toEqual({ source: null, answer: null, note: null, ...body, at: expect.any(String), reviewer: ADA });
      expect(lines().slice(0, -1), "earlier lines untouched").toEqual(before);
      expect(JSON.parse(lines().at(-1)!)).toEqual(kept);
    }
    expect(readdirSync(path.join(ROOT, "review"), { recursive: true }).sort()).toEqual([HALDEN, `${HALDEN}/decisions.jsonl`]);
  });

  it("the stories' stand-in answers with the same fields", async () => {
    const input = { question: "refund-timing", outcome: "source", source: SHIPPING, note: null } as const;
    const [real, story] = [await (await post(input)).json(), await fixtureClient(HALDEN).review(input)];
    expect(story).toEqual({ ok: true, data: { ...real, at: expect.any(String), reviewer: "owner@example.com" } });
  });

  it("refuses what isn't this company's question or one of its disagreeing documents", async () => {
    const before = lines();
    const other = fixtures("brightwater-labs").questions[0]!.id;
    for (const body of [
      { question: "nope", outcome: "close", note: "x" },
      { question: other, outcome: "close", note: "x" },
      { question: "refund-timing", outcome: "source", source: `raw/${HALDEN}/2026-11-20/returns-policy.md` },
      { question: "gift-cards", outcome: "source", source: TERMS },
    ]) expect((await post(body)).status, JSON.stringify(body)).toBe(404);
    expect(lines()).toEqual(before);
  });

  it("refuses a decision that is missing something, or says two things", async () => {
    const before = lines();
    for (const body of [
      { question: "refund-timing" },
      { question: "", outcome: "close", note: "x" },
      { question: "refund-timing", outcome: "maybe" },
      { question: "refund-timing", outcome: "source" },
      { question: "refund-timing", outcome: "answer", answer: "  " },
      { question: "refund-timing", outcome: "answer", answer: "a".repeat(MAX_OVERRIDE_CHARS + 1) },
      { question: "refund-timing", outcome: "close" },
      { question: "refund-timing", outcome: "close", note: "x", answer: "7 days" },
      { question: "refund-timing", outcome: "close", note: "x", target: `${HALDEN}/conflicts/refund-timing` },
    ]) expect((await post(body)).status, JSON.stringify(body).slice(0, 90)).toBe(400);
    expect(lines()).toEqual(before);
  });
});
