/**
 * The demo's recorded questions: which can be shown, which come first, and what
 * is said about each (docs/specs/s4b-1b-demo-list.md). No React.
 */
import type { KbClient, Result } from "../../lib/kb/client.ts";
import type { DemoQuestion, EvalRun, EvalRunSummary } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";

const SHOWN_FIRST = 6;
const MOST_PER_PROOF_POINT = 2;
const PROOF_POINTS = ["as-of", "conflict", "gap", "isolation", "canary", "injection", "unverified"];

export type DemoQuestions = {
  first: DemoQuestion[];
  /** What "Show all" adds, as recorded. */
  rest: DemoQuestion[];
};

/**
 * Null when the questions can't be checked against the eval run they came from,
 * because one that failed must never be shown as correct.
 */
export async function loadDemoQuestions(kb: KbClient): Promise<DemoQuestions | null> {
  const [recorded, runs] = await Promise.all([dataOf(kb.demoQuestions()), dataOf(kb.evalRuns())]);
  if (!isListOf(recorded, isDemoQuestion)) return null;
  const started = recorded[0]?.recorded_at;
  if (!started) return recorded.length === 0 ? { first: [], rest: [] } : null;

  const summary = isListOf(runs, isSummary) ? runs.find((run) => run.started === started) : undefined;
  const run = summary && (await dataOf(kb.evalRun(summary.id)));
  if (!isRun(run) || run.started !== started) return null;

  const passed: Checked[] = [];
  for (const asked of recorded) {
    const results = run.results.filter((result) => isSame(result, asked));
    if (results.length === 0 || asked.recorded_at !== started) return null;
    if (passed.some((other) => isSame(other.asked, asked))) continue;
    if (results.every((result) => result.pass)) passed.push({ asked, tags: results.flatMap((result) => result.tags) });
  }
  const first = pickFirst(passed);
  const rest = passed.filter((question) => !first.includes(question));
  const questionsOf = (checked: Checked[]) => checked.map(({ asked }) => asked);
  // With six or fewer in all, there is nothing for "Show all" to add.
  if (passed.length <= SHOWN_FIRST) return { first: questionsOf([...first, ...rest]), rest: [] };
  return { first: questionsOf(first), rest: questionsOf(rest) };
}

/** A recorded question that passed its eval, with that result's tags. */
type Checked = { asked: DemoQuestion; tags: string[] };

type Dated = Pick<DemoQuestion, "question" | "as_of">;
const isSame = (a: Dated, b: Dated) => a.question === b.question && a.as_of === b.as_of;
const asksAboutThePast = ({ as_of, recorded_at }: DemoQuestion) => as_of < recorded_at.slice(0, 10);
const isOnTwoDates = ({ question, as_of }: Dated, all: readonly Dated[]) =>
  all.some((other) => other.question === question && other.as_of !== as_of);

/** For variety: no proof point takes more than two of the six. */
function pickFirst(questions: readonly Checked[]): Checked[] {
  const all = questions.map(({ asked }) => asked);
  const first: Checked[] = [];
  const showing = (point: string, among: readonly Checked[]) => among.filter(({ tags }) => tags.includes(point)).length;

  function pick(candidate: Checked) {
    if (first.includes(candidate)) return;
    // The same words on another date come along, so both rules show side by side.
    const together = questions
      .filter(({ asked }) => asked.question === candidate.asked.question)
      .sort((a, b) => a.asked.as_of.localeCompare(b.asked.as_of));
    const next = [...first, ...together];
    if (next.length > SHOWN_FIRST) return;
    if (PROOF_POINTS.some((point) => showing(point, next) > MOST_PER_PROOF_POINT)) return;
    first.push(...together);
  }

  questions.filter(({ asked }) => asksAboutThePast(asked) || isOnTwoDates(asked, all)).forEach(pick);
  questions.filter(({ asked }) => asked.conflicts > 0).forEach(pick);
  for (const question of questions.filter(({ asked }) => asked.escalate)) {
    // Looked at one by one: each handoff picked shows more.
    if (PROOF_POINTS.some((point) => question.tags.includes(point) && showing(point, first) === 0)) pick(question);
  }
  questions.filter(({ asked }) => !asked.escalate).forEach(pick);
  // Only places still empty are left, such as when there are few answers or none.
  questions.forEach(pick);
  return first;
}

/**
 * What to say under a question. Its date, when it asks about the past or the same
 * words are also there on another date. And that it checks isolation, when it names
 * another company: a shortcut until the recorded data marks those questions.
 */
export function questionNotes(asked: DemoQuestion, all: readonly DemoQuestion[], otherCompanies: readonly string[]): string[] {
  const notes: string[] = [];
  if (asksAboutThePast(asked) || isOnTwoDates(asked, all)) notes.push(`As of ${longDate(asked.as_of)}`);
  if (otherCompanies.some((name) => words(asked.question).includes(words(name)))) {
    notes.push("Isolation check: names another company");
  }
  return notes;
}

/** Whole words only, so that a company named "Art" isn't found in "start". */
const words = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Null for a call that fails or rejects. Anything else is unknown until it is looked at. */
const dataOf = (call: Promise<Result<unknown>>): Promise<unknown> =>
  call.then((reply) => (reply.ok ? reply.data : null), () => null);

const isListOf = <T>(data: unknown, isItem: (item: unknown) => item is T): data is T[] => Array.isArray(data) && data.every(isItem);

function has(data: unknown, fields: Record<string, "string" | "boolean" | "number">): boolean {
  const found = data as Record<string, unknown> | null | undefined;
  return Object.entries(fields).every(([name, type]) => typeof found?.[name] === type);
}

const isDemoQuestion = (data: unknown): data is DemoQuestion =>
  has(data, { question: "string", as_of: "string", recorded_at: "string", escalate: "boolean", conflicts: "number" }) &&
  // A date that can't be read can't be shown.
  !Number.isNaN(Date.parse(`${(data as DemoQuestion).as_of}T00:00:00Z`));

const isSummary = (data: unknown): data is EvalRunSummary => has(data, { id: "string", started: "string" });

const isResult = (data: unknown): data is EvalRun["results"][number] =>
  has(data, { question: "string", as_of: "string", pass: "boolean" }) &&
  isListOf((data as EvalRun["results"][number]).tags, (tag): tag is string => typeof tag === "string");

const isRun = (data: unknown): data is EvalRun => has(data, { started: "string" }) && isListOf((data as EvalRun).results, isResult);
