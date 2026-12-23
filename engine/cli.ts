import { createInterface } from "node:readline/promises";
import { writeAnswers } from "./answers.ts";
import { buildDemoResponses } from "./demo.ts";
import { buildIndex } from "./indexer.ts";
import { EVAL_CONFIRM_ABOVE_USD, estimateRun, runEval } from "./eval-run.ts";
import { getProvider, isMockMode, mockProvider } from "./models/index.ts";
import { rel } from "./paths.ts";
import { checkEvals } from "./evals.ts";
import { lintTenant } from "./lint.ts";
import { ingest } from "./raw.ts";
import { assertTenant, loadTenants } from "./tenants.ts";

const [command, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith("--")));
const args = rest.filter((a) => !a.startsWith("--"));
const tenants = args.length ? args.map((a) => assertTenant(a).id) : loadTenants().map((t) => t.id);

async function confirm(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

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
    case "answers": {
      for (const t of tenants) {
        const { written, skipped } = await writeAnswers(t);
        for (const f of written) console.log(`wrote ${f}`);
        for (const s of skipped) console.log(`skipped ${s}`);
        console.log(`answers ${t}: ${written.length} written, ${skipped.length} skipped`);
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
    case "demo-build": {
      const { file, responses } = await buildDemoResponses(undefined, undefined, { latest: flags.has("--latest") });
      for (const f of responses.from) console.log(`from ${f}`);
      console.log(`demo-build: ${responses.entries.length} answers written to ${rel(file)}`);
      return 0;
    }
    case "check-evals": {
      const { verified, problems } = await checkEvals();
      for (const p of problems) console.log(`FAIL ${p}`);
      console.log(`check-evals: ${verified} quotes verified, ${problems.length} problems`);
      return problems.length ? 1 : 0;
    }
    case "eval": {
      const live = flags.has("--live");
      if (live && isMockMode()) {
        console.error("--live needs ANTHROPIC_API_KEY in .env.local (and not NODE_ENV=test or CANON_MOCK=1). Without it, evals run in mock mode.");
        return 2;
      }
      const provider = live ? await getProvider() : mockProvider;
      const batch = live && flags.has("--batch");
      if (live) {
        let total = 0;
        for (const t of tenants) {
          const est = await estimateRun(t, batch);
          total += est.usd;
          console.log(`estimate ${t}: ${est.questions} questions, about $${est.usd.toFixed(2)}${batch ? " (batch, half price)" : ""}, based on ${est.basis}`);
        }
        if (total > EVAL_CONFIRM_ABOVE_USD && !flags.has("--yes") && !(await confirm(`Estimated $${total.toFixed(2)} total. Run it? [y/N] `))) {
          console.log("Cancelled. Nothing was spent.");
          return 1;
        }
      }
      let failed = false;
      for (const t of tenants) {
        const { run, file } = await runEval(t, provider, { batch });
        const s = run.summary;
        console.log(`eval ${t} [${run.provider}${batch ? ", batch" : ""}]: ${s.passed}/${s.total} passed (${Math.round(s.pass_rate * 100)}%), leak test ${s.leak_test}, ${s.escalations} escalations, ${s.grounding_failures} grounding failures, $${s.cost_usd.toFixed(4)}`);
        for (const r of run.results.filter((r) => !r.pass)) console.log(`  fail ${r.id}: ${r.failures.join("; ")}`);
        if (file) console.log(`  wrote ${rel(file)}`);
        if (s.leak_test === "fail") failed = true;
      }
      return failed ? 1 : 0;
    }
    default:
      console.error("Usage: tsx engine/cli.ts <ingest|answers|index|lint|check-evals|eval> [tenant...] [--live] [--batch] [--yes]");
      return 2;
  }
}

main().then((code) => process.exit(code), (err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
