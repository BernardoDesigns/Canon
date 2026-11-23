import { describe, expect, it, vi } from "vitest";
import { kbClient } from "../../lib/kb/client.ts";

const fakeFetch = (status: number, body: unknown) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));

describe("lib/kb browser client", () => {
  it("puts the tenant in the URL only and posts the body as JSON", async () => {
    const f = fakeFetch(200, { answer: "ok" });
    const r = await kbClient("halden-goods", { fetch: f as unknown as typeof fetch }).ask({ question: "q", as_of: "2026-11-22" });
    expect(r).toEqual({ ok: true, data: { answer: "ok" } });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe("/api/halden-goods/ask");
    expect(init!.method).toBe("POST");
    expect(JSON.parse(String(init!.body))).toEqual({ question: "q", as_of: "2026-11-22" });
  });
  it("hits the right path for each call and escapes ids", async () => {
    const f = fakeFetch(200, []);
    const c = kbClient("acme", { fetch: f as unknown as typeof fetch, base: "https://x.test" });
    await c.demoQuestions();
    await c.decisions();
    await c.evalRuns();
    await c.evalRun("../other");
    await c.review({ target: "acme/clauses/a@v1", decision: "approve" });
    expect(f.mock.calls.map(([u, i]) => `${i?.method ?? "GET"} ${u}`)).toEqual([
      "GET https://x.test/api/acme/ask",
      "GET https://x.test/api/acme/review",
      "GET https://x.test/api/acme/eval-runs",
      "GET https://x.test/api/acme/eval-runs/..%2Fother",
      "POST https://x.test/api/acme/review",
    ]);
  });
  it("turns error responses into a typed failure with the stable state", async () => {
    const r = await kbClient("acme", { fetch: fakeFetch(429, { state: "limit_reached", error: "Daily limit." }) as unknown as typeof fetch }).ask({ question: "q" });
    expect(r).toEqual({ ok: false, status: 429, state: "limit_reached", error: "Daily limit." });
  });
});
