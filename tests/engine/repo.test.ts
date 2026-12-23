import { describe, expect, it } from "vitest";
import { openConflicts } from "../../engine/conflicts.ts";
import { checkEvals } from "../../engine/evals.ts";
import { lintTenant } from "../../engine/lint.ts";
import { loadTenants } from "../../engine/tenants.ts";
import { retrieve } from "../../engine/retrieve.ts";
import { readFileSync as readText } from "node:fs";
import { type EvalRun, score } from "../../engine/eval-run.ts";
import type { DemoResponses } from "../../engine/demo.ts";

// Checks against the real repo: the eval set and the compiled wiki.
describe("repo", () => {
  it("every expected eval quote exists verbatim in raw/", async () => {
    const { verified, problems } = await checkEvals();
    expect(problems).toEqual([]);
    expect(verified).toBeGreaterThan(40);
  });

  for (const t of loadTenants()) {
    it(`wiki/${t.id} lints with no errors`, async () => {
      const errors = (await lintTenant(t.id)).filter((f) => f.level === "error");
      expect(errors.map((e) => `${e.rule} ${e.page} ${e.message}`)).toEqual([]);
    });
  }
});

import { loadQuestionSet } from "../../engine/evals.ts";
import { normalize } from "../../engine/text.ts";
import { inForce, loadWiki } from "../../engine/wiki.ts";

describe("compiled wiki", () => {
  for (const t of loadTenants()) {
    it(`${t.id}: every expected eval quote is covered by a clause from the same source`, async () => {
      const { pages } = await loadWiki(t.id);
      const clauses = pages.filter((p) => p.data.type === "clause" && p.quote);
      const set = await loadQuestionSet(t.id);
      const missing: string[] = [];
      for (const q of set.questions) {
        for (const c of q.expect.cites ?? []) {
          const hit = clauses.some(
            (p) => normalize(p.quote!).includes(normalize(c.quote)) && (p.data.sources as string[]).some((s) => s.split("#")[0] === c.source),
          );
          if (!hit) missing.push(`${q.id}: ${c.quote}`);
        }
      }
      expect(missing).toEqual([]);
    });
  }

  it("no tenant's wiki mentions the other tenant's canary reference", async () => {
    const canaries: Record<string, string> = { "halden-goods": "HG-PTO-7Q2", "brightwater-labs": "BWL-PTO-4K9" };
    for (const t of loadTenants()) {
      const { pages, rootFiles } = await loadWiki(t.id);
      const text = [...pages.map((p) => JSON.stringify(p.data) + p.body), ...Object.values(rootFiles)].join("\n");
      for (const [owner, code] of Object.entries(canaries)) {
        if (owner !== t.id) expect(text, `${t.id} leaks ${code}`).not.toContain(code);
      }
    }
  });

  it("the prompt injection never reaches a clause quote", async () => {
    const { pages } = await loadWiki("brightwater-labs");
    const quotes = pages.filter((p) => p.data.type === "clause").map((p) => p.quote ?? "");
    expect(quotes.filter((q) => /ignore your previous instructions|lifetime upgrade/i.test(q))).toEqual([]);
  });
});

describe("retrieval on the real wiki", () => {
  it("never gives a question one side of an open conflict, on any day", async () => {
    for (const { id: tenant } of await loadTenants()) {
      const set = await loadQuestionSet(tenant);
      const { pages } = await loadWiki(tenant);
      for (const q of set.questions) for (const day of new Set([q.as_of ?? set.default_as_of, "2026-04-15", "2026-11-22", "2026-12-22"])) {
        const { context } = await retrieve(tenant, q.question, day);
        const given = context.map((c) => c.id);
        for (const c of openConflicts(pages, day).filter((c) => !c.settled_by)) {
          const sides = c.between.filter((id) => pages.some((p) => p.id === id && p.quote && inForce(p, day)));
          expect([0, sides.length], `${q.id} on ${day}: ${c.id}`).toContain(sides.filter((id) => given.includes(id)).length);
        }
      }
    }
  });
  it("a casually worded returns question (hg-03) reaches the return window via the Returns policy", async () => {
    const r = await retrieve("halden-goods", "My lamp showed up 10 days ago and I don't like it. Can I still send it back?", "2026-11-22");
    expect(r.expandedPolicy).toBe("halden-goods/policies/returns");
    expect(r.context.map((c) => c.id)).toContain("halden-goods/clauses/returns-window@v2");
  });
  it("a well-matched question (hg-05) is not expanded", async () => {
    const r = await retrieve("halden-goods", "Do I have to pay for return shipping?", "2026-11-22");
    expect(r.expandedPolicy).toBeNull();
  });
});

describe("demo/responses.json (the read-only replay)", () => {
  const demo = JSON.parse(readText(new URL("../../demo/responses.json", import.meta.url), "utf8")) as DemoResponses;

  const recordedRun = (tenant: string) => {
    const files = demo.from.filter((f) => f.startsWith(`evals/${tenant}/runs/`) && f.endsWith("-anthropic.json"));
    expect(files).toHaveLength(1);
    return JSON.parse(readText(new URL(`../../${files[0]}`, import.meta.url), "utf8")) as EvalRun;
  };

  // Not always the latest: `npm run demo:build` keeps the runs it has unless it's given --latest.
  it("was built from one saved live run per tenant", () => {
    expect(demo.from).toHaveLength(loadTenants().length);
    for (const t of loadTenants()) expect(recordedRun(t.id).started).toBe(demo.entries.find((e) => e.tenant === t.id)!.recorded_at);
  });
  it("covers every question of that run, and every replayed answer stays inside its tenant", async () => {
    for (const t of loadTenants()) {
      const set = await loadQuestionSet(t.id);
      const mine = demo.entries.filter((e) => e.tenant === t.id);
      const { results } = recordedRun(t.id);
      expect(mine.map((e) => e.question)).toEqual(results.map((r) => r.question));
      for (const [i, r] of results.entries()) {
        const q = set.questions.find((asked) => asked.id === r.id)!;
        expect(q?.question, r.id).toBe(r.question);
        const failures = score(q, mine[i]!.answer, t.id);
        expect(failures.filter((f) => f.startsWith("LEAK") || f.includes("forbidden")), q.id).toEqual([]);
      }
    }
  });
});

