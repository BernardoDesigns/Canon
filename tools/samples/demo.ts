/**
 * Makes the finished company the read-only demo shows as "Your company", in demo/mine/ (docs/specs/demo-samples.md):
 *   tsx tools/samples/demo.ts                                        its pages, for free, from samples/larkspur-climbing/saved/
 *   tsx --env-file=<.env.local> tools/samples/demo.ts --record       its answers, once, by the real model. It costs money
 * The sample documents themselves stay in samples/. Only a check opens them.
 */
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeCompany } from "../../engine/company.ts";
import { buildDemoResponses } from "../../engine/demo.ts";
import { runEval } from "../../engine/eval-run.ts";
import { lintTenant } from "../../engine/lint.ts";
import { recordSpend } from "../../engine/models/cost.ts";
import { getProvider } from "../../engine/models/index.ts";
import { ROOT } from "../../engine/paths.ts";
import { OWN, type Saved, view } from "../../engine/setup-state.ts";

export const DEMO_COMPANY = path.join(ROOT, "demo", OWN);
const SAMPLES = path.join(ROOT, "samples/larkspur-climbing");
/** No new question is sent once the run has spent this much. */
const RUN_BUDGET_USD = 0.5;

/** Writes the company into an empty folder, with the documents, as if it was made on the day the model read them. */
export async function makeCompany(root: string): Promise<void> {
  const saved = JSON.parse(await readFile(path.join(SAMPLES, "saved/setup.json"), "utf8")) as Saved;
  const day = saved.documents[0]!.added;
  await mkdir(path.join(root, "config"), { recursive: true });
  await writeFile(path.join(root, "config/tenants.yaml"), `tenants:\n  - {id: ${OWN}, name: Your company, kind: private, description: Added documents}\n`);
  for (const d of saved.documents) await cp(path.join(SAMPLES, "start-here", d.name), path.join(root, d.path));
  const documents = saved.documents.map((d) => ({ ...d, reading: d.reading ?? { rules: [], instructions: [], date: null } }));
  await writeCompany(OWN, documents, saved.comparison, { root, today: day });
  const errors = (await lintTenant(OWN, root)).filter((f) => f.level === "error");
  if (errors.length) throw new Error(`The pages have ${errors.length} lint errors, the first: ${errors[0]!.rule} ${errors[0]!.message}`);
  // What the Documents page shows. Adding the samples costs nothing, so neither did this.
  const setup = view({ ...saved, pages: 1, spent_usd: 0, samples: day }, null);
  await writeFile(path.join(root, "setup.json"), `${JSON.stringify(setup, null, 2)}\n`);
}

/** The parts of the company that are kept in demo/mine/. */
export const KEPT = ["config", "wiki", "setup.json"];

async function pages(): Promise<void> {
  const made = await mkdtemp(path.join(tmpdir(), "canon-demo-company-"));
  await makeCompany(made);
  for (const part of KEPT) {
    await rm(path.join(DEMO_COMPANY, part), { recursive: true, force: true });
    await cp(path.join(made, part), path.join(DEMO_COMPANY, part), { recursive: true });
  }
  await rm(made, { recursive: true, force: true });
}

async function record(): Promise<void> {
  const runs = path.join(DEMO_COMPANY, "evals", OWN, "runs");
  if (existsSync(runs) && (await readdir(runs)).length) throw new Error("The answers are recorded already. A paid run is never made twice by accident.");
  const provider = await getProvider();
  if (provider.name === "mock") throw new Error("There is no key, so there is no real model to record.");
  process.env.CANON_DAILY_BUDGET_USD = String(RUN_BUDGET_USD);
  const { run, file } = await runEval(OWN, provider, { root: DEMO_COMPANY });
  // The company has its own count of money, so the day's shared one is told too.
  await recordSpend(run.summary.cost_usd);
  console.log(`${run.summary.passed} of ${run.summary.total} passed, $${run.summary.cost_usd.toFixed(4)}, ${file}`);
  for (const r of run.results) console.log(`${r.pass ? "pass" : "FAIL"} ${r.id} ${r.question} | ${r.answer.answer ?? r.answer.escalate_reason}${r.failures.length ? ` | ${r.failures.join("; ")}` : ""}`);
  await buildDemoResponses(DEMO_COMPANY);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await (process.argv.includes("--record") ? record() : pages());
