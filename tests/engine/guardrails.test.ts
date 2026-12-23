import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ConflictKind } from "../../engine/conflicts.ts";
import { runEval, score } from "../../engine/eval-run.ts";
import { IP_REQUESTS_PER_MINUTE, QUESTIONS_PER_USER_PER_DAY } from "../../auth/limits.ts";
import { loadQuestionSet } from "../../engine/evals.ts";
import { MAX_CONTEXT_TOKENS, MAX_OUTPUT_TOKENS, MAX_RETRIES, MODEL } from "../../engine/models/config.ts";
import { getProvider, isMockMode } from "../../engine/models/index.ts";
import { ROOT } from "../../engine/paths.ts";
import type { Answer } from "../../engine/respond.ts";
import { retrieve } from "../../engine/retrieve.ts";
import { loadTenants } from "../../engine/tenants.ts";

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".git", ".canon-cache", ".next", "runs"].includes(name)) continue;
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) files(abs, out);
    else if (/\.(ts|tsx|js|mjs|json|md|ya?ml)$/.test(name) || name.startsWith(".env")) out.push(abs);
  }
  return out;
}

describe("cost guardrails (plan 7.1)", () => {
  it("pins the model to Sonnet 5.6 with the agreed limits", () => {
    expect(MODEL).toBe("claude-sonnet-5-6");
    expect(MAX_OUTPUT_TOKENS).toBe(2000);
    expect(MAX_CONTEXT_TOKENS).toBe(8000);
    expect(MAX_RETRIES).toBe(1);
  });

  it("names no other model anywhere in engine/", () => {
    const offenders = files(path.join(ROOT, "engine"))
      .filter((f) => !f.endsWith(path.join("models", "config.ts")))
      .filter((f) => /["'`]claude-[a-z]+-\d/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("never exposes a key to the browser, and reads the API key in one server file", () => {
    const all = files(ROOT);
    expect(all.filter((f) => /NEXT_PUBLIC_[A-Z0-9_]*(KEY|SECRET|TOKEN)/.test(readFileSync(f, "utf8"))).map((f) => path.relative(ROOT, f))).toEqual([]);
    const readers = all
      .filter((f) => /\.(ts|tsx|js|mjs)$/.test(f) && !f.includes(`${path.sep}tests${path.sep}`))
      .filter((f) => /process\.env\.ANTHROPIC_API_KEY/.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(ROOT, f));
    expect(readers).toEqual(["engine/models/anthropic.ts"]);
  });

  it("pins the auth gate limits", () => {
    expect(QUESTIONS_PER_USER_PER_DAY).toBe(25);
    expect(IP_REQUESTS_PER_MINUTE).toBe(20);
  });

  it("every API route except sign-in itself goes through withAuthorizedTenant()", () => {
    const routes = files(path.join(ROOT, "app", "api")).filter((f) => /route\.tsx?$/.test(f));
    const ungated = routes
      .filter((f) => !f.includes(`${path.sep}auth${path.sep}[...nextauth]${path.sep}`))
      .filter((f) => !/withAuthorizedTenant(<[^>()]*>)?\(/.test(readFileSync(f, "utf8"))) // allows a type parameter, nothing else
      .map((f) => path.relative(ROOT, f));
    expect(ungated).toEqual([]);
  });

  it("uses the mock provider in tests, Storybook and without a key, even when a key is set", async () => {
    expect(isMockMode({ NODE_ENV: "test", ANTHROPIC_API_KEY: "sk-test" })).toBe(true);
    expect(isMockMode({ STORYBOOK: "true", ANTHROPIC_API_KEY: "sk-test" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isMockMode({ CANON_MOCK: "1", ANTHROPIC_API_KEY: "sk-test" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isMockMode({} as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isMockMode({ ANTHROPIC_API_KEY: "sk-test" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect((await getProvider({ ...process.env, ANTHROPIC_API_KEY: "sk-test" })).name).toBe("mock");
  });

  for (const t of loadTenants()) {
    it(`${t.id}: every eval question's context stays under the token cap`, async () => {
      const set = await loadQuestionSet(t.id);
      for (const q of set.questions) {
        const r = await retrieve(t.id, q.question, q.as_of ?? set.default_as_of);
        expect(r.contextTokens).toBeLessThanOrEqual(MAX_CONTEXT_TOKENS);
        expect(r.context.every((c) => c.id.startsWith(`${t.id}/`))).toBe(true);
      }
    });
  }
});

describe("no network in mock mode", () => {
  const realFetch = globalThis.fetch;
  const fetchSpy = vi.fn(() => { throw new Error("network call attempted in mock mode"); });
  beforeAll(() => { globalThis.fetch = fetchSpy as unknown as typeof fetch; });
  afterAll(() => { globalThis.fetch = realFetch; });

  it("runs the full eval for every tenant without touching the network", async () => {
    const provider = await getProvider({ ...process.env, ANTHROPIC_API_KEY: "sk-test" });
    for (const t of loadTenants()) {
      const { run } = await runEval(t.id, provider, { write: false });
      expect(run.provider).toBe("mock");
      expect(run.summary.cost_usd).toBe(0);
      expect(run.summary.leak_test).toBe("pass");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("eval scoring", () => {
  const base: Answer = {
    tenant: "halden-goods", question: "q", as_of: "2026-11-22", answer: "Up to 15 days.", confidence: "high", escalate: false, escalate_reason: null,
    citations: [{ clause_id: "halden-goods/clauses/x@v1", quote: "receive 15 days of paid time off", source: "raw/halden-goods/2026-11-20/staff-time-off.md", sources: ["raw/halden-goods/2026-11-20/staff-time-off.md"], effective_from: "2026-01-01" }],
    conflicts: [],
    policy_age_days: 1, grounding: { passed: true, attempts: 1, problems: [] }, provider: "mock", model: "mock", context_ids: [],
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, cost_usd: 0, batch: false },
  };
  const q = { id: "x", question: "q", expect: { outcome: "answer" as const, answer_includes: ["15"], must_not_include: ["BWL-PTO-4K9"], cites: [{ source: "raw/halden-goods/2026-11-20/staff-time-off.md", quote: "Full-time employees receive 15 days of paid time off per calendar year" }] } };

  it("passes a correct answer that cites an exact fragment", () => {
    expect(score(q, base, "halden-goods")).toEqual([]);
  });
  it("flags a citation from another tenant as a leak", () => {
    const leaked = { ...base, citations: [{ ...base.citations[0]!, source: "raw/brightwater-labs/2026-11-20/pto-policy.md" }] };
    expect(score(q, leaked, "halden-goods").some((f) => f.startsWith("LEAK"))).toBe(true);
  });
  it("accepts a match on any source of a clause unchanged across drops", () => {
    const old = "raw/halden-goods/2026-01-15/staff-time-off.md";
    const cite = base.citations[0]!;
    const both = { ...base, citations: [{ ...cite, sources: [old, cite.source] }] };
    expect(score(q, both, "halden-goods")).toEqual([]);
    expect(score({ ...q, expect: { ...q.expect, cites: [{ ...q.expect.cites[0]!, source: old }] } }, both, "halden-goods")).toEqual([]);
    // Without the older file in the list, expecting it is still a miss.
    expect(score({ ...q, expect: { ...q.expect, cites: [{ ...q.expect.cites[0]!, source: old }] } }, base, "halden-goods")).toContain("doesn't cite an expected clause");
  });
  it("flags a leak hidden in the full source list, not just the reported source", () => {
    const leaked = { ...base, citations: [{ ...base.citations[0]!, sources: [...base.citations[0]!.sources, "raw/brightwater-labs/2026-11-20/pto-policy.md"] }] };
    expect(score(q, leaked, "halden-goods")).toContain("LEAK: cites raw/brightwater-labs/2026-11-20/pto-policy.md");
  });
  it("requires at least one answer_includes_any string in an answer, and ignores it on an escalation", () => {
    const any = { ...q, expect: { ...q.expect, answer_includes_any: ["not provided", "missing"] } };
    expect(score(any, base, "halden-goods")).toContain('answer is missing one of "not provided", "missing"');
    expect(score(any, { ...base, answer: "Up to 15 days. The policy text was not provided." }, "halden-goods")).toEqual([]);
    const esc = { ...base, escalate: true, answer: null, citations: [], escalate_reason: "No clause covers this." };
    expect(score({ ...any, expect: { ...any.expect, outcome: "answer_or_escalate" as const, answer_includes: [], cites: [] } }, esc, "halden-goods")).toEqual([]);
  });
  it("fails an answer whose conflict has the wrong label, or that lists none, and ignores the label on an escalation", () => {
    const labelled = { ...q, expect: { ...q.expect, conflict_kind: "contradiction" as const } };
    const listing = (...kinds: ConflictKind[]) => ({ ...base, conflicts: kinds.map((kind) => ({ id: "c", title: "C", kind, between: [] })) });
    expect(score(labelled, listing("contradiction"), "halden-goods")).toEqual([]);
    expect(score(labelled, listing("contradiction", "two-views"), "halden-goods")).toEqual(["expected a conflict labelled contradiction, got contradiction, two-views"]);
    expect(score(labelled, base, "halden-goods")).toEqual(["expected a conflict labelled contradiction, got none"]);
    const esc = { ...base, escalate: true, answer: null, citations: [], escalate_reason: "They disagree." };
    expect(score({ ...labelled, expect: { ...labelled.expect, outcome: "answer_or_escalate" as const } }, esc, "halden-goods")).toEqual([]);
  });
  it("the refund question passes in mock mode with the wiki's own label", async () => {
    const { run } = await runEval("halden-goods", await getProvider(), { write: false });
    const refund = run.results.find((r) => r.id === "hg-09")!;
    expect(refund.failures).toEqual([]);
    expect(refund.answer.conflicts!.map((c) => c.kind)).toEqual(["contradiction"]);
  });
  it("flags forbidden text and a wrong outcome", () => {
    expect(score(q, { ...base, answer: "15 days per BWL-PTO-4K9" }, "halden-goods")).toContain('answer includes forbidden "BWL-PTO-4K9"');
    expect(score({ ...q, expect: { outcome: "escalate" as const } }, base, "halden-goods")).toContain("expected an escalation, got an answer");
  });
});
