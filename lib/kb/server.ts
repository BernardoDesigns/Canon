/**
 * The typed reader the app uses on the server. Every function takes an
 * AuthorizedTenant, which only withAuthorizedTenant() can create, so nothing
 * here can be reached for a tenant that hasn't passed the gate.
 *
 * A person's own company has its own root folder, so the same reader serves it (engine/setup.ts writes it).
 *
 * Writes: one, recordDecision(), and it only appends to review/<tenant>/decisions.jsonl.
 * Nothing here writes to wiki/ or raw/.
 */
import { existsSync } from "node:fs";
import { appendFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { AuthorizedTenant, GateUser } from "../../auth/gate.ts";
import { openConflicts } from "../../engine/conflicts.ts";
import type { EvalRun as SavedRun } from "../../engine/eval-run.ts";
import { type ExpectedById, isLive, scoreRun, withExpected } from "../../engine/eval-score.ts";
import { loadQuestionSet } from "../../engine/evals.ts";
import { readIndex } from "../../engine/indexer.ts";
import { ROOT } from "../../engine/paths.ts";
import { type QuestionKind, parseQuestions } from "../../engine/questions.ts";
import { respond } from "../../engine/respond.ts";
import { getSetup, OWN, ownFolder } from "../../engine/setup-state.ts";
import { inForce, loadWiki, type Page } from "../../engine/wiki.ts";
import { clauseTitles, clauseView } from "./clause.ts";
import { traceRun } from "./trace.ts";
import type { ApiError, AskInput, ClauseView, Decision, EvalRun, EvalRunSummary, IndexPage, OpenQuestion, ReviewInput, TenantIndex, TitledAnswer, WikiRule } from "./types.ts";

const today = () => new Date().toISOString().slice(0, 10);
const RUN_ID = /^[0-9A-Za-z-]+$/;

export async function getIndex(t: AuthorizedTenant): Promise<TenantIndex> {
  return readIndex(t.id, t.root);
}

/** One page by id, or null. An id from another tenant is simply not found. */
export async function getPage(t: AuthorizedTenant, id: string): Promise<IndexPage | null> {
  if (!id.startsWith(`${t.id}/`)) return null;
  return (await getIndex(t)).pages.find((p) => p.id === id) ?? null;
}

/** The ids of the clauses in force on a date, by the engine's own rule. */
const inForceIds = (pages: Page[], asOf: string) => new Set(pages.filter((p) => p.data.type === "clause" && inForce(p, asOf)).map((p) => p.id));

/** Clause versions in force on a date, the set the responder answers from. */
export async function clausesInForce(t: AuthorizedTenant, asOf = today()): Promise<IndexPage[]> {
  const { pages } = await loadWiki(t.id, t.root);
  const live = inForceIds(pages, asOf);
  return (await getIndex(t)).pages.filter((p) => live.has(p.id));
}

/** One clause by its name and version (`returns-window@v2`), with the wording to compare it with, or null. */
export async function getClause(t: AuthorizedTenant, name: string): Promise<ClauseView | null> {
  const [{ pages }, wiki] = await Promise.all([getIndex(t), loadWiki(t.id, t.root)]);
  return clauseView(pages, openConflicts(wiki.pages, today()), `${t.id}/clauses/${name}`, today());
}

/** Every rule in force today, each with its other wording, and whether an earlier version exists. Kept in step with the fixture copy by tests/api/wiki.test.ts. */
export async function getWiki(t: AuthorizedTenant): Promise<WikiRule[]> {
  const day = today();
  // The engine's own rule decides what is in force, so the Wiki lists what Ask answers from.
  const [{ pages }, wiki] = await Promise.all([getIndex(t), loadWiki(t.id, t.root)]);
  const live = inForceIds(wiki.pages, day);
  const conflicts = openConflicts(wiki.pages, day);
  const clauses = pages.filter((p) => p.type === "clause" && p.quote);
  const name = (id: string) => id.split("@")[0];
  return clauses
    .filter((c) => live.has(c.id))
    .map((c) => ({
      ...clauseView(pages, conflicts, c.id, day)!,
      changed: clauses.some((o) => name(o.id) === name(c.id) && (o.version ?? 0) < (c.version ?? 0)),
      topics: pages.filter((p) => p.type === "topic" && p.links.includes(c.id)).map((p) => ({ id: p.id, title: p.title })),
    }));
}

/** The items of a company's open-questions.md, with the titles of the documents and pages they name. Lint keeps every field filled. */
export function openQuestions({ pages, rootFiles }: Awaited<ReturnType<typeof loadWiki>>): OpenQuestion[] {
  return parseQuestions(rootFiles["open-questions.md"] ?? "").map(({ title, note, fields, sources, about }) => ({
    id: fields.id,
    kind: fields.kind as QuestionKind,
    title,
    note,
    owner: fields.owner,
    status: fields.status,
    opened: fields.opened,
    sources: [...new Set(sources.map((s) => s.split("#")[0]!))].map((path) => ({
      path,
      title: String(pages.find((p) => p.data.type === "source" && p.data.raw_path === path)?.data.title ?? path),
    })),
    about: pages.filter((p) => about.includes(p.id)).map((p) => ({ id: p.id, type: String(p.data.type), title: String(p.data.title) })),
  }));
}

/** Everything a company's documents leave open, in the order compile filed them. */
export async function getQuestions(t: AuthorizedTenant): Promise<OpenQuestion[]> {
  return openQuestions(await loadWiki(t.id, t.root));
}

/**
 * Why a person's own company can't be asked anything yet, or null. Checked before the responder, so a question it can't
 * answer never reaches the model.
 */
export async function notYet(t: AuthorizedTenant, user: GateUser): Promise<Pick<ApiError, "state" | "error"> | null> {
  if (t.id !== OWN) return null;
  const { state, answers, documents } = await getSetup(ownFolder(user.email));
  if (answers) return null;
  if (state === "reading" || state === "comparing") return { state: "still_reading", error: "Canon is still reading your documents. Ask again when they are ready." };
  const why = {
    empty: "Your company has no documents yet. Add some, and Canon can answer from them.",
    waiting: "Your documents haven't been read yet, so there is nothing to answer from.",
    failed: "Canon couldn't finish your company's pages. Read the documents again to retry.",
    ready: `Canon found no rules in your ${documents.length === 1 ? "document" : "documents"}, so there is nothing to answer from.`,
  }[state];
  return { state: "no_documents", error: why };
}

/** Answers through the responder: grounding check, retry limit, daily budget and dedupe all apply. */
export async function ask(t: AuthorizedTenant, input: AskInput, opts: Pick<NonNullable<Parameters<typeof respond>[3]>, "ledger" | "onStep" | "throwWhenSpent"> = {}): Promise<TitledAnswer> {
  const answer = await respond(t.id, input.question, input.as_of ?? today(), { root: t.root, ledger: ROOT, ...opts });
  return { ...answer, clause_titles: clauseTitles((await getIndex(t)).pages, answer) };
}

const decisionsFile = (t: AuthorizedTenant) => path.join(t.root, "review", t.id, "decisions.jsonl");

export async function listDecisions(t: AuthorizedTenant): Promise<Decision[]> {
  const file = decisionsFile(t);
  if (!existsSync(file)) return [];
  return (await readFile(file, "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l) as Decision);
}

export class NotFoundError extends Error {}

/**
 * Appends one human decision, about a page in this tenant's wiki or one of its open questions.
 * The reviewer is the signed-in user. Append-only: earlier lines are never touched.
 */
export async function recordDecision(t: AuthorizedTenant, reviewer: GateUser, input: Required<ReviewInput>, now = new Date()): Promise<Decision> {
  const by = { at: now.toISOString(), reviewer: reviewer.email };
  let decision: Decision;
  if ("question" in input) {
    const { question, outcome, source, answer, note } = input;
    const asked = (await getQuestions(t)).find((q) => q.id === question);
    if (!asked) throw new NotFoundError(`No open question ${question} in this knowledge base`);
    // Only sources that disagree can have a right one.
    if (source && !(asked.kind === "conflict" && asked.sources.some((s) => s.path === source))) throw new NotFoundError(`${source} isn't one of the documents that disagree on ${question}`);
    decision = { ...by, question, outcome, source, answer, note };
  } else {
    const { target, decision: kind, note, override } = input;
    if (!(await getPage(t, target))) throw new NotFoundError(`No page ${target} in this knowledge base`);
    decision = { ...by, target, decision: kind, note, override };
  }
  const file = decisionsFile(t);
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, JSON.stringify(decision) + "\n");
  return decision;
}

const runsDir = (t: AuthorizedTenant) => path.join(t.root, "evals", t.id, "runs");

async function runIds(t: AuthorizedTenant): Promise<string[]> {
  const dir = runsDir(t);
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length)).filter((id) => RUN_ID.test(id));
}

const readRun = async (t: AuthorizedTenant, id: string) => JSON.parse(await readFile(path.join(runsDir(t), `${id}.json`), "utf8")) as SavedRun;

/** What each of this company's eval questions should do today, for runs that didn't save it. */
export async function expectedToday(tenant: string, root = ROOT): Promise<ExpectedById> {
  if (!existsSync(path.join(root, "evals", tenant, "questions.yaml"))) return new Map();
  return new Map((await loadQuestionSet(tenant, root)).questions.map((q) => [q.id, q.expect.outcome]));
}

/** Runs as the list sends them: newest first, without the per-question results, each live one with its score. */
export function runSummaries(runs: readonly { id: string; run: SavedRun }[], today: ExpectedById): EvalRunSummary[] {
  let before: SavedRun | null = null;
  const oldestFirst = [...runs].sort((a, b) => a.run.started.localeCompare(b.run.started)).map(({ id, run: saved }) => {
    const run = withExpected(saved, today);
    const { results: _results, ...rest } = run;
    const summary = { id, ...rest, score: scoreRun(run, before) };
    if (isLive(run)) before = run;
    return summary;
  });
  return oldestFirst.reverse();
}

/** This tenant's eval runs, newest first, without the per-question results. */
export async function listEvalRuns(t: AuthorizedTenant): Promise<EvalRunSummary[]> {
  const runs = await Promise.all((await runIds(t)).map(async (id) => ({ id, run: await readRun(t, id) })));
  return runSummaries(runs, await expectedToday(t.id, t.root));
}

/** One run with every question's result, traced when it is live, or null. Only ids that exist in this tenant's runs folder resolve. */
export async function getEvalRun(t: AuthorizedTenant, id: string): Promise<EvalRun | null> {
  const ids = await runIds(t);
  if (!ids.includes(id)) return null;
  const run = withExpected(await readRun(t, id), await expectedToday(t.id, t.root));
  if (!isLive(run)) return run;
  return traceRun(t.id, run, (await Promise.all(ids.map((other) => readRun(t, other)))).filter(isLive), t.root);
}
