import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { conflictsFor, openConflicts } from "./conflicts.ts";
import type { EvalRun } from "./eval-run.ts";
import { ROOT, rel } from "./paths.ts";
import type { Answer } from "./respond.ts";
import { loadTenants } from "./tenants.ts";
import { trimStrayBraces } from "./text.ts";
import { loadWiki } from "./wiki.ts";

export interface DemoEntry {
  tenant: string;
  question: string;
  as_of: string;
  /** When the answer was produced: the eval run's start time. */
  recorded_at: string;
  answer: Answer;
}

export interface DemoResponses {
  built: string;
  /** The live eval run files the answers were copied from. */
  from: string[];
  entries: DemoEntry[];
}

export const DEMO_FILE = "demo/responses.json";

/**
 * Builds demo/responses.json from one live eval run per tenant, so the
 * read-only demo replays real answers at no cost. It keeps the runs the file
 * was built from, so a new eval run doesn't change what the demo shows. With
 * `latest`, or for a tenant not in the file yet, it takes the latest live run. Fails loudly rather than
 * shipping a replay that would show a leak, an ungrounded answer, or nothing.
 *
 * Two things differ from the recorded run, which is never edited: each answer
 * gets the conflicts open in the wiki now, and extra closing braces are dropped
 * from a reason, both as the responder does for a new answer.
 */
export async function buildDemoResponses(root = ROOT, now = new Date(), opts: { latest?: boolean } = {}): Promise<{ file: string; responses: DemoResponses }> {
  const entries: DemoEntry[] = [];
  const from: string[] = [];
  const out = path.join(root, DEMO_FILE);
  const kept = !opts.latest && existsSync(out) ? (JSON.parse(await readFile(out, "utf8")) as DemoResponses).from : [];
  for (const { id: tenant } of loadTenants(root)) {
    const dir = path.join(root, "evals", tenant, "runs");
    const files = existsSync(dir) ? (await readdir(dir)).filter((f) => f.endsWith("-anthropic.json")) : [];
    if (!files.length) throw new Error(`No live eval run for ${tenant} in evals/${tenant}/runs/. Run \`npm run eval -- ${tenant} --live\` first.`);
    const runs = await Promise.all(files.map(async (f) => ({ file: path.join(dir, f), run: JSON.parse(await readFile(path.join(dir, f), "utf8")) as EvalRun })));
    runs.sort((a, b) => b.run.started.localeCompare(a.run.started));
    const { file, run } = runs.find((r) => kept.includes(rel(r.file, root))) ?? runs[0]!;
    const name = rel(file, root);
    if (run.tenant !== tenant) throw new Error(`${name} says tenant ${run.tenant}, expected ${tenant}`);
    if (run.summary.leak_test !== "pass") throw new Error(`${name} failed the leak test; refusing to replay it`);
    const { pages } = await loadWiki(tenant, root);
    for (const r of run.results) {
      const a: Answer = {
        ...r.answer,
        conflicts: conflictsFor(r.answer.citations, openConflicts(pages, r.as_of)),
        escalate_reason: r.answer.escalate_reason && trimStrayBraces(r.answer.escalate_reason, `${name} ${r.id}`),
      };
      if (a.tenant !== tenant) throw new Error(`${name} ${r.id}: answer belongs to ${a.tenant}`);
      if (!a.escalate && !a.grounding.passed) throw new Error(`${name} ${r.id}: answered without passing the grounding check; refusing to replay it`);
      for (const c of a.citations) {
        for (const s of [c.source, ...(c.sources ?? [])]) if (!s.startsWith(`raw/${tenant}/`)) throw new Error(`${name} ${r.id}: cites ${s}, outside raw/${tenant}/`);
      }
      entries.push({ tenant, question: r.question, as_of: r.as_of, recorded_at: run.started, answer: a });
    }
    from.push(name);
  }
  const responses: DemoResponses = { built: now.toISOString(), from, entries };
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(responses, null, 2) + "\n");
  // Read it back: a write that didn't land must not pass silently.
  const check = JSON.parse(await readFile(out, "utf8")) as DemoResponses;
  if (check.entries.length !== entries.length || check.built !== responses.built) throw new Error(`${DEMO_FILE} did not write correctly`);
  return { file: out, responses };
}
