/**
 * Read-only demo replay. Answers come from demo/responses.json in the company's own
 * root (real answers from the latest live eval runs) and nothing here can create a model provider.
 */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AuthorizedTenant } from "../../auth/gate.ts";
import { DEMO_FILE, type DemoResponses } from "../../engine/demo.ts";
import { readIndex } from "../../engine/indexer.ts";
import { normalize } from "../../engine/text.ts";
import { clauseTitles } from "./clause.ts";
import type { AskInput, DemoQuestion, ReplayInfo, TitledAnswer } from "./types.ts";

const SUGGESTIONS = 5;
const key = (q: string) => normalize(q).toLowerCase().replace(/[\s?.!]+$/, "");

async function load(root: string): Promise<DemoResponses> {
  const file = path.join(root, DEMO_FILE);
  if (!existsSync(file)) throw new Error(`${DEMO_FILE} is missing. Run \`npm run demo:build\` before serving DEMO_MODE=readonly.`);
  return JSON.parse(await readFile(file, "utf8")) as DemoResponses;
}

/** Every question this tenant has a recorded answer for, in recorded order. */
export async function demoQuestions(t: AuthorizedTenant): Promise<DemoQuestion[]> {
  return (await load(t.root)).entries
    .filter((e) => e.tenant === t.id)
    .map(({ question, as_of, recorded_at, answer }) => ({ question, as_of, recorded_at, escalate: answer.escalate, conflicts: answer.conflicts.length }));
}

/**
 * The recorded answer for this tenant and question (and as-of date, when given),
 * or an escalation that says the question isn't in the replay set.
 */
export async function replay(t: AuthorizedTenant, input: AskInput): Promise<TitledAnswer & { replay: ReplayInfo }> {
  const mine = (await load(t.root)).entries.filter((e) => e.tenant === t.id);
  const hit = mine.find((e) => key(e.question) === key(input.question) && (!input.as_of || e.as_of === input.as_of));
  if (hit) {
    const { pages } = await readIndex(t.id, t.root);
    return { ...hit.answer, clause_titles: clauseTitles(pages, hit.answer), replay: { replayed: true, recorded_at: hit.recorded_at } };
  }
  return {
    tenant: t.id,
    question: input.question,
    as_of: input.as_of ?? mine[0]?.as_of ?? new Date().toISOString().slice(0, 10),
    answer: null,
    citations: [],
    conflicts: [],
    confidence: "low",
    escalate: true,
    escalate_reason: "This demo replays recorded answers only, and this question isn't one of them. Try one of the suggested questions.",
    policy_age_days: null,
    grounding: { passed: true, attempts: 0, problems: [] },
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, cost_usd: 0, batch: false },
    provider: "replay",
    model: "replay",
    context_ids: [],
    replay: { replayed: false, suggestions: mine.filter((e) => !e.answer.escalate).slice(0, SUGGESTIONS).map((e) => e.question) },
  };
}
