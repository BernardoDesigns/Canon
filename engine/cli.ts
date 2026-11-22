import { buildIndex } from "./indexer.ts";
import { checkEvals } from "./evals.ts";
import { lintTenant } from "./lint.ts";
import { ingest } from "./raw.ts";
import { assertTenant, loadTenants } from "./tenants.ts";

const [command, ...args] = process.argv.slice(2);
const tenants = args.length ? args.map((a) => assertTenant(a).id) : loadTenants().map((t) => t.id);

async function main(): Promise<number> {
  switch (command) {
    case "ingest": {
      for (const t of tenants) {
        const results = await ingest(t);
        for (const r of results) console.log(`${r.file.path}  ${r.file.format}  ${r.chars} chars`);
        console.log(`ingest ${t}: ${results.length} files`);
      }
      return 0;
    }
    case "index": {
      for (const t of tenants) {
        const idx = await buildIndex(t);
        console.log(`index ${t}: ${idx.pages.length} pages, ${idx.edges.length} links`);
      }
      return 0;
    }
    case "lint": {
      let errors = 0;
      for (const t of tenants) {
        const findings = await lintTenant(t);
        for (const f of findings) console.log(`${f.level === "error" ? "ERROR" : "warn "} ${t}  ${f.rule}  ${f.page}  ${f.message}`);
        const e = findings.filter((f) => f.level === "error").length;
        console.log(`lint ${t}: ${e} errors, ${findings.length - e} warnings`);
        errors += e;
      }
      return errors ? 1 : 0;
    }
    case "check-evals": {
      const { verified, problems } = await checkEvals();
      for (const p of problems) console.log(`FAIL ${p}`);
      console.log(`check-evals: ${verified} quotes verified, ${problems.length} problems`);
      return problems.length ? 1 : 0;
    }
    default:
      console.error("Usage: tsx engine/cli.ts <ingest|index|lint|check-evals> [tenant...]");
      return 2;
  }
}

main().then((code) => process.exit(code), (err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
