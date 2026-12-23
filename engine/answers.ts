import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { ROOT } from "./paths.ts";
import { parseQuestions, type QuestionKind } from "./questions.ts";
import { loadWiki } from "./wiki.ts";

/** Files in raw/ with this prefix hold a person's answer. Only `npm run answers` writes them, and lint checks each one. */
export const ANSWER_PREFIX = "answer-";

/** Only these get a file. Nobody answers instructions planted for an AI. */
const ANSWERABLE: QuestionKind[] = ["gap", "missing-source", "conflict"];

/** The parts of a saved decision this needs. Decisions about pages have no `question`. */
interface SavedDecision {
  at: string;
  question?: string;
  outcome?: string;
  answer?: string | null;
}

/** The question a person was answering, from the heading of their answer file. Undefined for any other source. */
export async function questionAnswered(source: string, root = ROOT): Promise<string | undefined> {
  const file = source.split("#")[0]!;
  if (!path.basename(file).startsWith(ANSWER_PREFIX)) return undefined;
  return /^# (.+)/.exec(await read(path.join(root, file)))?.[1]?.trim();
}

export interface AnswerFile {
  path: string; // repo-relative
  text: string;
  question: string; // the id of the question it answers
  words: string; // the person's own, and the only ones a clause may quote
  day: string; // YYYY-MM-DD, when it was saved
  /** The day of the first decision after it that says something else. Left out while this one holds. */
  replaced?: string;
  /** The day the question was settled without an answer, after this one and any that followed it. */
  withdrawn?: string;
  /** Answers with the same number follow each other with no such decision in between. */
  run: number;
}

const read = async (file: string) => (existsSync(file) ? readFile(file, "utf8") : "");

/** The whole file. No email: who answered stays in review/. */
const render = (title: string, day: string, answer: string) => `# ${title}\n\nA person answered this in Review on ${day}.\n\n## Answer\n\n${answer}\n`;

/**
 * Every answer file a tenant's saved decisions allow, past answers included, and the ones that hold now (`current`).
 * The same decisions always give the same paths and text, so lint can tell a real answer from an invented one.
 */
export async function answerFiles(tenant: string, root = ROOT): Promise<{ all: AnswerFile[]; current: AnswerFile[]; skipped: string[] }> {
  const lines = (await read(path.join(root, "review", tenant, "decisions.jsonl"))).split("\n").filter(Boolean);
  const { pages, rootFiles } = await loadWiki(tenant, root);
  const twoViews = new Set(pages.filter((p) => p.data.type === "conflict" && p.data.kind === "two-views").map((p) => p.id));
  const questions = new Map(parseQuestions(rootFiles["open-questions.md"] ?? "").map((q) => [q.fields.id, q]));
  const byQuestion = new Map<string, SavedDecision[]>();
  for (const d of lines.map((l) => JSON.parse(l) as SavedDecision)) {
    if (d.question) byQuestion.set(d.question, [...(byQuestion.get(d.question) ?? []), d]);
  }

  const all: AnswerFile[] = [];
  const current: AnswerFile[] = [];
  const skipped: string[] = [];
  for (const [id, decisions] of byQuestion) {
    const holds = decisions.at(-1)!.outcome === "answer";
    const q = questions.get(id);
    // The id becomes a file name, so only a plain one will do.
    if (!q || !/^[a-z0-9-]+$/.test(id)) {
      if (holds) skipped.push(`${id}: no such question in open-questions.md`);
      continue;
    }
    if (!ANSWERABLE.includes(q.fields.kind as QuestionKind)) {
      if (holds) skipped.push(`${id}: instructions planted for an AI can't take a written answer as a source`);
      continue;
    }
    const bothHold = q.about.some((id) => twoViews.has(id));
    if (holds && bothHold) skipped.push(`${id}: both documents may be right, for different cases, so one answer can't replace them`);
    const isAnswer = (d?: SavedDecision) => d?.outcome === "answer" && Boolean(d.answer);
    // Saving the same words twice in a row isn't a new answer. After any other decision it is: they were withdrawn, and hold again.
    const changes = decisions.filter((d, i) => !isAnswer(d) || !isAnswer(decisions[i - 1]) || d.answer !== decisions[i - 1]!.answer);
    const answers = changes.filter(isAnswer);
    const perDay = new Map<string, number>();
    const files = answers.map((d) => {
      const day = d.at.slice(0, 10);
      const n = (perDay.get(day) ?? 0) + 1;
      perDay.set(day, n);
      const at = changes.indexOf(d);
      const replaced = changes[at + 1]?.at.slice(0, 10);
      const withdrawn = changes.slice(at).find((c) => !isAnswer(c))?.at.slice(0, 10);
      return {
        path: `raw/${tenant}/${day}/${ANSWER_PREFIX}${id}${n > 1 ? `.${n}` : ""}.md`,
        text: render(q.title, day, d.answer!),
        question: id,
        words: d.answer!,
        day,
        run: changes.slice(0, at).filter((c) => !isAnswer(c)).length,
        ...(replaced ? { replaced } : {}),
        ...(withdrawn ? { withdrawn } : {}),
      };
    });
    all.push(...files);
    if (holds && !bothHold && files.length) current.push(files.at(-1)!);
  }
  return { all, current, skipped };
}

/** Writes the answers that hold now and aren't in raw/ yet. Never changes a file that is already there. */
export async function writeAnswers(tenant: string, root = ROOT): Promise<{ written: string[]; skipped: string[] }> {
  const { current, skipped } = await answerFiles(tenant, root);
  const written: string[] = [];
  for (const file of current) {
    const abs = path.join(root, file.path);
    if (existsSync(abs)) continue;
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, file.text, { flag: "wx" });
    written.push(file.path);
  }
  return { written, skipped };
}
