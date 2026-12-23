import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** A tiny two-tenant repo in a temp folder: one raw file and a valid wiki for tenant "acme". */
export function makeFixture(overrides: Record<string, string | null> = {}): string {
  const root = mkdtempSync(path.join(tmpdir(), "canon-fixture-"));
  const files: Record<string, string> = {
    "config/tenants.yaml": "tenants:\n  - {id: acme, name: Acme, kind: test, description: test}\n  - {id: other, name: Other, kind: test, description: test}\n",
    "raw/acme/2026-01-01/policy.md": "# Acme policy\n\n## Returns\n\nReturns are accepted within **30 days** of delivery.\n",
    "raw/acme/2026-06-01/policy.md": "# Acme policy\n\n## Returns\n\nReturns are accepted within 14 days of delivery.\n",
    "raw/other/2026-01-01/policy.md": "# Other policy\n\nOther things.\n",
    "wiki/acme/index.md": "",
    "wiki/acme/log.md": "# log\n",
    "wiki/acme/open-questions.md": "# Open questions\n\nNone.\n",
    "wiki/acme/sources/2026-01-01-policy.md": page({ id: "acme/sources/2026-01-01-policy", type: "source", title: "Policy (Jan)", sources: ["raw/acme/2026-01-01/policy.md"], raw_path: "raw/acme/2026-01-01/policy.md", format: "md", drop_date: "2026-01-01", flags: [] }, "Feeds [[acme/policies/returns]]."),
    "wiki/acme/sources/2026-06-01-policy.md": page({ id: "acme/sources/2026-06-01-policy", type: "source", title: "Policy (Jun)", sources: ["raw/acme/2026-06-01/policy.md"], raw_path: "raw/acme/2026-06-01/policy.md", format: "md", drop_date: "2026-06-01", flags: [] }, "Feeds [[acme/policies/returns]]."),
    "wiki/acme/policies/returns.md": page({ id: "acme/policies/returns", type: "policy", title: "Returns", sources: ["raw/acme/2026-01-01/policy.md", "raw/acme/2026-06-01/policy.md"], area: "returns", clauses: ["acme/clauses/return-window@v1", "acme/clauses/return-window@v2"] }, "From [[acme/sources/2026-01-01-policy]] and [[acme/sources/2026-06-01-policy]]."),
    "wiki/acme/clauses/return-window@v1.md": clause(1, "2026-01-01", "2026-05-31", "superseded", null, "raw/acme/2026-01-01/policy.md", "Returns are accepted within 30 days of delivery."),
    "wiki/acme/clauses/return-window@v2.md": clause(2, "2026-06-01", null, "active", "acme/clauses/return-window@v1", "raw/acme/2026-06-01/policy.md", "Returns are accepted within 14 days of delivery."),
  };
  for (const [k, v] of Object.entries(overrides)) {
    if (v === null) delete files[k];
    else files[k] = v;
  }
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  return root;
}

export function page(data: Record<string, unknown>, body: string): string {
  const fm = Object.entries({ tenant: "acme", status: "active", updated: "2026-11-22", ...data })
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  return `---\n${fm}\n---\n\n${body}\n`;
}

export function clause(version: number, from: string, to: string | null, status: string, supersedes: string | null, source: string, quote: string): string {
  return page(
    { id: `acme/clauses/return-window@v${version}`, type: "clause", title: "Return window", sources: [source], status, policy: "acme/policies/returns", version, effective_from: from, effective_to: to, supersedes },
    `> ${quote}\n\nHow long you have to return something.`,
  );
}

/** An open-questions.md with one valid conflict question. A field set to null is left out. */
export function question(fields: Record<string, string | null> = {}): string {
  const all = { id: "q", kind: "conflict", owner: "unassigned", status: "open", opened: "2026-11-22", source: "raw/acme/2026-06-01/policy.md#returns", ...fields };
  const lines = Object.entries(all).filter(([, v]) => v !== null).map(([k, v]) => `- ${k}: ${v}`);
  return `# Open questions\n\nIntro.\n\n## Which one is right?\n\n${lines.join("\n")}\n\nThey differ.\n`;
}
