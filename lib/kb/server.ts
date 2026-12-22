/**
 * The typed reader the app uses on the server. Every function takes an
 * AuthorizedTenant, which only withAuthorizedTenant() can create, so nothing
 * here can be reached for a tenant that hasn't passed the gate.
 *
 * Writes: one, recordDecision(), and it only appends to review/<tenant>/decisions.jsonl.
 * Nothing here writes to wiki/ or raw/.
 */
import { existsSync } from "node:fs";
import { appendFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { AuthorizedTenant, GateUser } from "../../auth/gate.ts";
import { openConflicts } from "../../engine/conflicts.ts";
import type { EvalRun } from "../../engine/eval-run.ts";
import { readIndex } from "../../engine/indexer.ts";
import { ROOT } from "../../engine/paths.ts";
import { respond } from "../../engine/respond.ts";
import { inForce } from "../../engine/retrieve.ts";
import { loadWiki } from "../../engine/wiki.ts";
import { clauseTitles, clauseView } from "./clause.ts";
import type { AskInput, ClauseView, Decision, EvalRunSummary, IndexPage, ReviewInput, TenantIndex, TitledAnswer, WikiRule } from "./types.ts";

const today = () => new Date().toISOString().slice(0, 10);
const RUN_ID = /^[0-9A-Za-z-]+$/;

export async function getIndex(t: AuthorizedTenant): Promise<TenantIndex> {
  return readIndex(t.id, ROOT);
}

/** One page by id, or null. An id from another tenant is simply not found. */
export async function getPage(t: AuthorizedTenant, id: string): Promise<IndexPage | null> {
  if (!id.startsWith(`${t.id}/`)) return null;
  return (await getIndex(t)).pages.find((p) => p.id === id) ?? null;
}

/** Clause versions in force on a date, the set the responder answers from. */
export async function clausesInForce(t: AuthorizedTenant, asOf = today()): Promise<IndexPage[]> {
  const { pages } = await loadWiki(t.id, ROOT);
  const live = new Set(pages.filter((p) => p.data.type === "clause" && inForce(p, asOf)).map((p) => p.id));
  return (await getIndex(t)).pages.filter((p) => live.has(p.id));
}

/** One clause by its name and version (`returns-window@v2`), with the wording to compare it with, or null. */
export async function getClause(t: AuthorizedTenant, name: string): Promise<ClauseView | null> {
  const [{ pages }, wiki] = await Promise.all([getIndex(t), loadWiki(t.id, ROOT)]);
  return clauseView(pages, openConflicts(wiki.pages), `${t.id}/clauses/${name}`, today());
}

/** Every rule in force today, each with its other wording, and whether an earlier version exists. Kept in step with the fixture copy by tests/api/wiki.test.ts. */
export async function getWiki(t: AuthorizedTenant): Promise<WikiRule[]> {
  const day = today();
  // The engine's own rule decides what is in force, so the Wiki lists what Ask answers from.
  const [{ pages }, wiki, live] = await Promise.all([getIndex(t), loadWiki(t.id, ROOT), clausesInForce(t, day)]);
  const conflicts = openConflicts(wiki.pages);
  const clauses = pages.filter((p) => p.type === "clause" && p.quote);
  const name = (id: string) => id.split("@")[0];
  return live
    .filter((c) => c.quote)
    .map((c) => ({
      ...clauseView(pages, conflicts, c.id, day)!,
      changed: clauses.some((o) => name(o.id) === name(c.id) && (o.version ?? 0) < (c.version ?? 0)),
      topics: pages.filter((p) => p.type === "topic" && p.links.includes(c.id)).map((p) => ({ id: p.id, title: p.title })),
    }));
}

/** Answers through the responder: grounding check, retry limit, daily budget and dedupe all apply. */
export async function ask(t: AuthorizedTenant, input: AskInput): Promise<TitledAnswer> {
  const answer = await respond(t.id, input.question, input.as_of ?? today(), { root: ROOT });
  return { ...answer, clause_titles: clauseTitles((await getIndex(t)).pages, answer) };
}

const decisionsFile = (t: AuthorizedTenant) => path.join(ROOT, "review", t.id, "decisions.jsonl");

export async function listDecisions(t: AuthorizedTenant): Promise<Decision[]> {
  const file = decisionsFile(t);
  if (!existsSync(file)) return [];
  return (await readFile(file, "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l) as Decision);
}

export class NotFoundError extends Error {}

/**
 * Appends one human decision. The target must be a page in this tenant's wiki.
 * The reviewer is the signed-in user. Append-only: earlier lines are never touched.
 */
export async function recordDecision(t: AuthorizedTenant, reviewer: GateUser, input: Required<ReviewInput>, now = new Date()): Promise<Decision> {
  if (!(await getPage(t, input.target))) throw new NotFoundError(`No page ${input.target} in this knowledge base`);
  const decision: Decision = { at: now.toISOString(), reviewer: reviewer.email, target: input.target, decision: input.decision, note: input.note, override: input.override };
  const file = decisionsFile(t);
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, JSON.stringify(decision) + "\n");
  return decision;
}

const runsDir = (t: AuthorizedTenant) => path.join(ROOT, "evals", t.id, "runs");

async function runIds(t: AuthorizedTenant): Promise<string[]> {
  const dir = runsDir(t);
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length)).filter((id) => RUN_ID.test(id));
}

/** This tenant's eval runs, newest first, without the per-question results. */
export async function listEvalRuns(t: AuthorizedTenant): Promise<EvalRunSummary[]> {
  const runs = await Promise.all((await runIds(t)).map(async (id) => {
    const { results: _results, ...rest } = JSON.parse(await readFile(path.join(runsDir(t), `${id}.json`), "utf8")) as EvalRun;
    return { id, ...rest };
  }));
  return runs.sort((a, b) => b.started.localeCompare(a.started));
}

/** One run with every question's result, or null. Only ids that exist in this tenant's runs folder resolve. */
export async function getEvalRun(t: AuthorizedTenant, id: string): Promise<EvalRun | null> {
  if (!(await runIds(t)).includes(id)) return null;
  return JSON.parse(await readFile(path.join(runsDir(t), `${id}.json`), "utf8")) as EvalRun;
}
