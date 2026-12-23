import { describe, expect, it } from "vitest";
import { CONFLICT_KINDS } from "../../engine/conflicts.ts";
import { buildIndex } from "../../engine/indexer.ts";
import { lintTenant } from "../../engine/lint.ts";
import { clause, makeFixture, page, question } from "./fixture.ts";

async function lint(overrides: Record<string, string | null> = {}) {
  const root = makeFixture(overrides);
  await buildIndex("acme", root);
  return lintTenant("acme", root);
}
const rules = (fs: { level: string; rule: string }[]) => fs.filter((f) => f.level === "error").map((f) => f.rule);

describe("lint", () => {
  it("passes a valid wiki", async () => {
    expect(rules(await lint())).toEqual([]);
  });

  it("catches a quote that isn't verbatim, even one changed word", async () => {
    const bad = clause(2, "2026-06-01", null, "active", "acme/clauses/return-window@v1", "raw/acme/2026-06-01/policy.md", "Returns are accepted within 15 days of delivery.");
    expect(rules(await lint({ "wiki/acme/clauses/return-window@v2.md": bad }))).toContain("quote-not-verbatim");
  });

  it("matches quotes across markdown emphasis and line breaks", async () => {
    // v1's raw text has **30 days** in bold; the quote has plain text and still passes
    expect(rules(await lint())).not.toContain("quote-not-verbatim");
  });

  it("catches links and sources that cross tenants", async () => {
    const p = page({ id: "acme/policies/returns", type: "policy", title: "Returns", sources: ["raw/other/2026-01-01/policy.md"], area: "returns", clauses: ["acme/clauses/return-window@v1", "acme/clauses/return-window@v2"] }, "See [[other/policies/x]] and [[acme/sources/2026-01-01-policy]] and [[acme/sources/2026-06-01-policy]].");
    const found = rules(await lint({ "wiki/acme/policies/returns.md": p }));
    expect(found).toContain("cross-tenant-link");
    expect(found).toContain("cross-tenant-source");
  });

  it("catches two active versions and a broken version chain", async () => {
    const v1 = clause(1, "2026-01-01", "2026-05-31", "active", null, "raw/acme/2026-01-01/policy.md", "Returns are accepted within 30 days of delivery.");
    const found = rules(await lint({ "wiki/acme/clauses/return-window@v1.md": v1 }));
    expect(found).toContain("double-active");
    expect(found).toContain("version-chain");
  });

  it("catches overlapping effective dates", async () => {
    const v1 = clause(1, "2026-01-01", "2026-06-15", "superseded", null, "raw/acme/2026-01-01/policy.md", "Returns are accepted within 30 days of delivery.");
    expect(rules(await lint({ "wiki/acme/clauses/return-window@v1.md": v1 }))).toContain("overlapping-dates");
  });

  it("catches orphans, missing fields and review state in frontmatter", async () => {
    const orphan = page({ id: "acme/topics/lonely", type: "topic", title: "Lonely", sources: [], related: [], review: "approved" }, "Nobody links here.");
    const found = rules(await lint({ "wiki/acme/topics/lonely.md": orphan }));
    expect(found).toContain("orphan");
    expect(found).toContain("review-in-frontmatter");
    const noArea = page({ id: "acme/policies/returns", type: "policy", title: "Returns", sources: [], clauses: ["acme/clauses/return-window@v1", "acme/clauses/return-window@v2"] }, "[[acme/sources/2026-01-01-policy]] [[acme/sources/2026-06-01-policy]]");
    expect(rules(await lint({ "wiki/acme/policies/returns.md": noArea }))).toContain("missing-field");
  });

  it("reports flagged sources and open conflicts as warnings, not errors", async () => {
    const flagged = page({ id: "acme/sources/2026-06-01-policy", type: "source", title: "Policy (Jun)", sources: ["raw/acme/2026-06-01/policy.md"], raw_path: "raw/acme/2026-06-01/policy.md", format: "md", drop_date: "2026-06-01", flags: ["prompt-injection"] }, "Feeds [[acme/policies/returns]].");
    const findings = await lint({
      "wiki/acme/sources/2026-06-01-policy.md": flagged,
      "wiki/acme/open-questions.md": question({ kind: "planted-instructions", about: "[[acme/sources/2026-06-01-policy]]" }),
    });
    expect(rules(findings)).toEqual([]);
    expect(findings.some((f) => f.level === "warning" && f.rule === "flag:prompt-injection")).toBe(true);
  });

  it("needs one of the three labels on a conflict, and keeps a labelled one open", async () => {
    const between = ["acme/clauses/return-window@v1", "acme/clauses/return-window@v2"];
    const conflict = (kind: Record<string, unknown>) => ({
      "wiki/acme/conflicts/k.md": page({ id: "acme/conflicts/k", type: "conflict", title: "K", sources: [], between, resolution: "open", ...kind }, "K."),
      "wiki/acme/open-questions.md": question({ about: "[[acme/conflicts/k]]" }),
    });
    for (const kind of CONFLICT_KINDS) {
      const findings = await lint(conflict({ kind }));
      expect(rules(findings), kind).toEqual([]);
      expect(findings.some((f) => f.rule === "open-conflict"), kind).toBe(true);
    }
    expect(rules(await lint(conflict({})))).toEqual(["missing-field"]);
    for (const kind of ["contradicts", "Superseded", "", null, ["superseded"]]) {
      expect(rules(await lint(conflict({ kind }))), JSON.stringify(kind)).toEqual(["bad-kind"]);
    }
  });

  it("requires every page to be in the index", async () => {
    const root = makeFixture();
    expect(rules(await lintTenant("acme", root))).toContain("not-indexed");
  });
});
