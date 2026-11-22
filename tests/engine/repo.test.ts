import { describe, expect, it } from "vitest";
import { checkEvals } from "../../engine/evals.ts";
import { lintTenant } from "../../engine/lint.ts";
import { loadTenants } from "../../engine/tenants.ts";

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
import { loadWiki } from "../../engine/wiki.ts";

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
