import { DECISIONS, type AskInput, type ReviewInput } from "./types.ts";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export const MAX_QUESTION_CHARS = 1000;
export const MAX_NOTE_CHARS = 2000;
export const MAX_OVERRIDE_CHARS = 5000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const optionalText = (v: unknown, name: string, max: number): Parsed<string | null> => {
  if (v === undefined || v === null || v === "") return { ok: true, value: null };
  if (typeof v !== "string") return { ok: false, error: `${name} must be text` };
  if (v.length > max) return { ok: false, error: `${name} is over ${max} characters` };
  return { ok: true, value: v.trim() || null };
};

/** Validates an ask body. Unknown fields, including any `tenant`, are ignored. */
export function parseAskInput(body: unknown): Parsed<AskInput> {
  if (!isRecord(body)) return { ok: false, error: "Send a JSON object" };
  const q = body.question;
  if (typeof q !== "string" || !q.trim()) return { ok: false, error: "question is required" };
  if (q.length > MAX_QUESTION_CHARS) return { ok: false, error: `question is over ${MAX_QUESTION_CHARS} characters` };
  const asOf = body.as_of;
  if (asOf !== undefined && (typeof asOf !== "string" || !DATE.test(asOf) || Number.isNaN(Date.parse(asOf)))) {
    return { ok: false, error: "as_of must be a date, YYYY-MM-DD" };
  }
  return { ok: true, value: { question: q.trim(), ...(asOf ? { as_of: asOf } : {}) } };
}

/** Validates a review body. Who reviewed comes from the session, never from the body. */
export function parseReviewInput(body: unknown): Parsed<Required<ReviewInput>> {
  if (!isRecord(body)) return { ok: false, error: "Send a JSON object" };
  if (typeof body.target !== "string" || !body.target.trim()) return { ok: false, error: "target is required" };
  if (!DECISIONS.includes(body.decision as never)) return { ok: false, error: `decision must be one of ${DECISIONS.join(", ")}` };
  const note = optionalText(body.note, "note", MAX_NOTE_CHARS);
  if (!note.ok) return note;
  const override = optionalText(body.override, "override", MAX_OVERRIDE_CHARS);
  if (!override.ok) return override;
  if (body.decision === "override" && !override.value) return { ok: false, error: "override needs the text that should replace the page's claim" };
  if (body.decision !== "override" && override.value) return { ok: false, error: "override text only goes with an override decision" };
  return { ok: true, value: { target: body.target.trim(), decision: body.decision as ReviewInput["decision"], note: note.value, override: override.value } };
}
