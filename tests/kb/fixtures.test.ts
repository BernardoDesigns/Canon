import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures, SCENARIOS } from "../../lib/kb/fixtures/index.ts";
import type { DemoResponses } from "../../engine/demo.ts";
import { loadTenants } from "../../engine/tenants.ts";

// Same canaries as tests/engine/repo.test.ts.
const CANARIES: Record<string, string> = { "halden-goods": "HG-PTO-7Q2", "brightwater-labs": "BWL-PTO-4K9" };
const raw = (t: string) => readFileSync(new URL(`../../lib/kb/fixtures/${t}.ts`, import.meta.url), "utf8");
/** What the demo route lists for a tenant, from the file it reads. */
const recordedQuestions = (tenant: string) =>
  (JSON.parse(readFileSync(new URL("../../demo/responses.json", import.meta.url), "utf8")) as DemoResponses).entries
    .filter((e) => e.tenant === tenant)
    .map((e) => ({ question: e.question, as_of: e.as_of, recorded_at: e.recorded_at, escalate: e.answer.escalate, conflicts: e.answer.conflicts.length }));
const pending = Symbol("pending");
const settle = <T>(p: Promise<T>) => Promise.race([p, new Promise<typeof pending>((r) => setTimeout(() => r(pending), 50))]);

describe("fixtures (plan section 5)", () => {
  it("cover exactly the tenants in config/tenants.yaml", () => {
    expect([...FIXTURE_TENANTS].sort()).toEqual(loadTenants().map((t) => t.id).sort());
  });

  it("fixtureClient has exactly the shape of kbClient", () => {
    const real = kbClient("halden-goods", { fetch: (() => Promise.reject(new Error("no network"))) as typeof fetch });
    for (const s of SCENARIOS) expect(Object.keys(fixtureClient("halden-goods", s)).sort()).toEqual(Object.keys(real).sort());
  });

  it("an unknown tenant throws instead of falling back to another tenant", () => {
    expect(() => fixtureClient("nobody")).toThrow(/No fixtures/);
  });

  for (const tenant of FIXTURE_TENANTS) {
    describe(tenant, () => {
      const f = fixtures(tenant);

      it("holds only this tenant's content", () => {
        expect(f.tenant.id).toBe(tenant);
        expect(f.index.tenant).toBe(tenant);
        expect(f.index.pages.every((p) => p.id.startsWith(`${tenant}/`))).toBe(true);
        expect(f.answers.every((a) => a.tenant === tenant)).toBe(true);
        expect(f.evalRuns.every((r) => r.tenant === tenant)).toBe(true);
        expect([f.latestRun, ...f.olderRuns].every((r) => r.tenant === tenant)).toBe(true);
        const ids = new Set(f.index.pages.map((p) => p.id));
        expect(f.decisions.every((d) => "target" in d && ids.has(d.target))).toBe(true);
      });

      it("contains no other tenant's canary or tenant id", () => {
        const text = raw(tenant);
        for (const [owner, code] of Object.entries(CANARIES)) {
          if (owner === tenant) continue;
          expect(text, `${tenant} fixture leaks ${code}`).not.toContain(code);
          expect(text, `${tenant} fixture names ${owner}`).not.toContain(owner);
        }
      });

      it("includes recorded answers and a full live eval run", () => {
        expect(f.answers.length).toBeGreaterThan(0);
        expect(f.latestRun.provider).not.toBe("mock");
        expect(f.latestRun.results.length).toBeGreaterThan(0);
      });

      it("recorded answers carry their open conflicts, and no reason ends in a stray brace", () => {
        const refund = "How long does it take to get my refund after you receive my return?";
        for (const { question, answer } of f.answers) {
          const expected = tenant === "halden-goods" && question === refund ? ["halden-goods/conflicts/refund-timing"] : [];
          expect(answer.conflicts.map((c) => c.id), question).toEqual(expected);
          expect(answer.conflicts.map((c) => c.kind), question).toEqual(expected.map(() => "contradiction"));
          expect(answer.escalate_reason ?? "", question).not.toMatch(/\}\s*$/);
        }
      });

      it("every scenario behaves as documented", async () => {
        const ok = fixtureClient(tenant, "ok");
        const q = f.answers[0]!;
        const answered = await ok.ask({ question: q.question, as_of: q.as_of });
        expect(answered.ok && answered.data).toEqual({ ...q.answer, clause_titles: expect.any(Object) });
        const runs = await ok.evalRuns();
        expect(runs.ok && runs.data.length).toBe(f.evalRuns.length);
        const latestId = f.evalRuns.find((r) => r.started === f.latestRun.started)!.id;
        const run = await ok.evalRun(latestId);
        expect(run.ok && run.data.results.length).toBe(f.latestRun.results.length);

        // Every live run opens with its own questions, not only the latest.
        for (const s of f.evalRuns.filter((r) => r.score)) {
          const opened = await ok.evalRun(s.id);
          expect(opened.ok && [opened.data.started, opened.data.results.length], s.id).toEqual([s.started, s.summary.total]);
          expect(opened.ok && opened.data.results.every((r) => r.expected), s.id).toBe(true);
        }

        const listed = await ok.demoQuestions();
        expect(listed.ok && listed.data).toEqual(recordedQuestions(tenant));

        const empty = fixtureClient(tenant, "empty");
        expect(await empty.demoQuestions()).toEqual({ ok: true, data: [] });
        expect(await empty.decisions()).toEqual({ ok: true, data: [] });
        expect(await empty.evalRuns()).toEqual({ ok: true, data: [] });

        const err = await fixtureClient(tenant, "error").decisions();
        expect(err.ok).toBe(false);
        if (!err.ok) expect([err.status, err.state]).toEqual([429, "rate_limited"]);

        expect(await settle(fixtureClient(tenant, "loading").decisions())).toBe(pending);
      });
    });
  }

  it("between them, the tenants include a superseded clause, a conflict and a flagged source", () => {
    const pages = FIXTURE_TENANTS.flatMap((t) => fixtures(t).index.pages);
    expect(pages.some((p) => p.type === "clause" && p.status === "superseded"), "superseded clause").toBe(true);
    expect(pages.some((p) => p.type === "conflict"), "conflict").toBe(true);
    expect(pages.some((p) => p.type === "source" && (p.flags?.length ?? 0) > 0), "flagged source").toBe(true);
  });

  it("the demo's questions include a past date, an open conflict and a handoff to list first", () => {
    const halden = recordedQuestions("halden-goods");
    expect(halden.some((q) => q.as_of < q.recorded_at.slice(0, 10)), "past date").toBe(true);
    expect(halden.some((q) => q.conflicts > 0), "open conflict").toBe(true);
    for (const t of FIXTURE_TENANTS) expect(recordedQuestions(t).some((q) => q.escalate), `${t}: handoff`).toBe(true);
  });

  it("the fixture client is browser-safe: no Node, engine or server imports", () => {
    const src = readFileSync(new URL("../../lib/kb/fixtures/index.ts", import.meta.url), "utf8");
    const imports = [...src.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]!);
    expect(imports.filter((i) => i.startsWith("node:") || i.includes("engine/") || /\/(server|demo)\.ts$/.test(i) || i.endsWith("build.ts"))).toEqual([]);
  });
});
