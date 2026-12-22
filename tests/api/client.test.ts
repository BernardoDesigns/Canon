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
    await c.clause("returns-window@v2");
    await c.clause("../other");
    await c.review({ target: "acme/clauses/a@v1", decision: "approve" });
    expect(f.mock.calls.map(([u, i]) => `${i?.method ?? "GET"} ${u}`)).toEqual([
      "GET https://x.test/api/acme/ask",
      "GET https://x.test/api/acme/review",
      "GET https://x.test/api/acme/eval-runs",
      "GET https://x.test/api/acme/eval-runs/..%2Fother",
      "GET https://x.test/api/acme/clauses/returns-window%40v2",
      "GET https://x.test/api/acme/clauses/..%2Fother",
      "POST https://x.test/api/acme/review",
    ]);
  });
  it("turns error responses into a typed failure with the stable state", async () => {
    const r = await kbClient("acme", { fetch: fakeFetch(429, { state: "limit_reached", error: "Daily limit." }) as unknown as typeof fetch }).ask({ question: "q" });
    expect(r).toEqual({ ok: false, status: 429, state: "limit_reached", error: "Daily limit." });
  });
  it("keeps the wait the server asks for, and adds none when it doesn't", async () => {
    const reply = (wait: string) => (async () => new Response(JSON.stringify({ state: "rate_limited", error: "Wait." }), { status: 429, headers: { "retry-after": wait } })) as unknown as typeof fetch;
    const ask = (wait: string) => kbClient("acme", { fetch: reply(wait) }).ask({ question: "q" });
    expect(await ask("42")).toEqual({ ok: false, status: 429, state: "rate_limited", error: "Wait.", retry_after_seconds: 42 });
    for (const odd of ["0", "-5", "soon"]) expect(await ask(odd), odd).not.toHaveProperty("retry_after_seconds");
  });
  it("keeps the reply's real status, whatever its body says", async () => {
    const r = await kbClient("acme", { fetch: fakeFetch(503, { ok: true, status: "fail", error: "Down." }) as unknown as typeof fetch }).ask({ question: "q" });
    expect(r).toEqual({ ok: false, status: 503, error: "Down." });
  });
  it("calls a broken reply from the server a server error, not a bad request", async () => {
    const broken = (status: number) => (async () => new Response("<html>", { status })) as unknown as typeof fetch;
    expect(await kbClient("acme", { fetch: broken(500) }).ask({ question: "q" })).toMatchObject({ status: 500, state: "server_error" });
    expect(await kbClient("acme", { fetch: broken(413) }).ask({ question: "q" })).toMatchObject({ status: 413, state: "bad_request" });
  });
});
