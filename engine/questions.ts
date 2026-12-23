import { linksIn } from "./wiki.ts";

/**
 * Why compile filed a question. `conflict`: sources disagree. `missing-source`: a source mentions a document that
 * isn't in raw/. `planted-instructions`: a source tells an AI what to do. `gap`: no document covers the topic.
 */
export const QUESTION_KINDS = ["conflict", "missing-source", "planted-instructions", "gap"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export const isQuestionKind = (v: unknown): v is QuestionKind => QUESTION_KINDS.includes(v as QuestionKind);

/** The kind of question each flag on a source page needs. */
export const FLAG_KIND: Record<string, QuestionKind> = {
  "prompt-injection": "planted-instructions",
  "unverified-reference": "missing-source",
};

export const QUESTION_FIELDS = ["id", "kind", "owner", "status", "opened", "source"] as const;

/** One item of a tenant's open-questions.md, as written. A field that is missing is an empty string, which lint refuses. */
export interface QuestionItem {
  title: string;
  fields: Record<(typeof QUESTION_FIELDS)[number], string>;
  /** Raw paths with an optional #anchor. Empty for a gap, whose source says `none`. */
  sources: string[];
  /** The pages it is about. */
  about: string[];
  /** The plain words under the fields. */
  note: string;
}

/** Every `## ` heading is one question: its fields as a list, then a note. Text before the first heading is the file's intro. */
export function parseQuestions(text: string): QuestionItem[] {
  return text.split(/^## /m).slice(1).map((block) => {
    const [title = "", ...lines] = block.split("\n");
    const found: Record<string, string> = {};
    const note: string[] = [];
    for (const line of lines) {
      // Fields come first: once the note has started, a list in it is part of the note.
      const field = note.length ? null : /^- ([a-z]+):\s*(.*)$/.exec(line);
      if (field) found[field[1]!] = field[2]!.trim();
      else if (note.length || line.trim()) note.push(line);
    }
    const source = found.source ?? "";
    return {
      title: title.trim(),
      fields: Object.fromEntries(QUESTION_FIELDS.map((f) => [f, found[f] ?? ""])) as QuestionItem["fields"],
      sources: source === "none" ? [] : source.split(",").map((s) => s.trim()).filter(Boolean),
      about: linksIn(found.about ?? ""),
      note: note.join("\n").trim(),
    };
  });
}
