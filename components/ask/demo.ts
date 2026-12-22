/**
 * The demo's recorded questions: which can be shown, which come first, and what
 * is said about each (docs/specs/s4b-1b-demo-list.md), or why none can be
 * (docs/specs/s4b-1c-demo-page.md). No React.
 */
import type { KbClient, Result } from "../../lib/kb/client.ts";
import type { ApiError, DemoQuestion, EvalRun, EvalRunSummary } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import { failureOf, type Failure } from "./outcome.ts";

const SHOWN_FIRST = 6;
const MOST_PER_PROOF_POINT = 2;
const PROOF_POINTS = ["as-of", "conflict", "gap", "isolation", "canary", "injection", "unverified"];

export type DemoQuestions = {
  first: DemoQuestion[];
  /** What "Show all" adds, as recorded. */
  rest: DemoQuestion[];
  failure?: undefined;
};

/** `ended` when the demo is over, so loading again would only fail again. */
export type DemoFailure = Failure;

/** The questions, or why they can't be shown. */
export type LoadedQuestions = DemoQuestions | { failure: DemoFailure };

/** What the API only says outside demo mode, and the demo never passes on. */
const ENDED_STATES: readonly ApiError["state"][] = ["signed_out", "not_allowed", "limit_reached"];

/**
 * A failure when the questions can't be checked against the eval run they came
 * from, because one that failed must never be shown as correct.
 */
export async function loadDemoQuestions(kb: KbClient): Promise<LoadedQuestions> {
  const [recorded, runs] = await Promise.all([
    read(kb.demoQuestions(), (data) => isListOf(data, isDemoQuestion)),
    read(kb.evalRuns(), (data) => isListOf(data, isSummary)),
  ]);
  if (recorded.failure) return recorded;
  const started = recorded.data[0]?.recorded_at;
  if (started === undefined) return { first: [], rest: [] };

  if (runs.failure) return runs;
  const summary = runs.data.find((run) => run.started === started);
  if (!summary) return notChecked();
  const run = await read(kb.evalRun(summary.id), isRun);
  if (run.failure) return run;
  if (run.data.started !== started) return notChecked();

  const passed: Checked[] = [];
  for (const asked of recorded.data) {
    const results = run.data.results.filter((result) => isSame(result, asked));
    if (results.length === 0 || asked.recorded_at !== started) return notChecked();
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

export type Dated = Pick<DemoQuestion, "question" | "as_of">;
export const isSame = (a: Dated, b: Dated) => a.question === b.question && a.as_of === b.as_of;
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

/**
 * Under a recorded answer. When it was recorded on the day it answers for, the date
 * line above already says that day, so the note doesn't say it again.
 */
export function recordedNote(recordedAt: string, asOf: string, today: string): string {
  const day = recordedAt.slice(0, 10);
  if (day !== asOf) return `This answer was recorded on ${longDate(day)}.`;
  return day === today ? "This answer was recorded today." : "This answer was recorded that day.";
}

/** Whole words only, so that a company named "Art" isn't found in "start". */
const words = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Why a reply is no use, as the demo says it: for the list and for a question. */
export function demoFailureOf(reply: Result<unknown> | null, at: number): DemoFailure {
  const failure = failureOf(reply, at);
  if (!reply || reply.ok || !ENDED_STATES.includes(reply.state)) return failure;
  // The demo has its own words for these, so the live page's panel never comes of them.
  const { signIn: _, ...ended } = failure;
  return { ...ended, why: "The demo has ended. Reload the page.", canAskAgain: false, waitSeconds: 0, ended: true };
}

const notChecked = (): { failure: Failure } => ({
  failure: {
    why: "Canon couldn't confirm which recorded answers passed their checks, so it isn't showing any.",
    canAskAgain: true,
    at: Date.now(),
    waitSeconds: 0,
  },
});

type Read<T> = { data: T; failure?: undefined } | { failure: DemoFailure };

/** What came back is unknown until it is looked at. */
async function read<T>(call: Promise<Result<unknown>>, isData: (data: unknown) => data is T): Promise<Read<T>> {
  // A lost connection rejects. Every other failure is a result.
  const reply = await call.catch(() => null);
  return reply?.ok && isData(reply.data) ? { data: reply.data } : { failure: demoFailureOf(reply, Date.now()) };
}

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
