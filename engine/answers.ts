import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { ROOT } from "./paths.ts";
import { parseQuestions, type QuestionKind } from "./questions.ts";

/** Files in raw/ with this prefix hold a person's answer. Only `npm run answers` writes them, and lint checks each one. */
export const ANSWER_PREFIX = "answer-";

/** Only these get a file. Where sources disagree, both would still be quoted, so a third voice settles nothing. */
const ANSWERABLE: QuestionKind[] = ["gap", "missing-source"];

/** The parts of a saved decision this needs. Decisions about pages have no `question`. */
interface SavedDecision {
  at: string;
  question?: string;
  outcome?: string;
  answer?: string | null;
}

export interface AnswerFile {
  path: string; // repo-relative
  text: string;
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
  const questions = new Map(parseQuestions(await read(path.join(root, "wiki", tenant, "open-questions.md"))).map((q) => [q.fields.id, q]));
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
      if (holds) skipped.push(`${id}: only a gap or a missing document can take a written answer as a source, and this is "${q.fields.kind}"`);
      continue;
    }
    // Saving the same words again isn't a new answer.
    const answers = decisions.filter((d) => d.outcome === "answer" && d.answer).filter((d, i, list) => d.answer !== list[i - 1]?.answer);
    const perDay = new Map<string, number>();
    const files = answers.map((d) => {
      const day = d.at.slice(0, 10);
      const n = (perDay.get(day) ?? 0) + 1;
      perDay.set(day, n);
      return { path: `raw/${tenant}/${day}/${ANSWER_PREFIX}${id}${n > 1 ? `.${n}` : ""}.md`, text: render(q.title, day, d.answer!) };
    });
    all.push(...files);
    if (holds && files.length) current.push(files.at(-1)!);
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
