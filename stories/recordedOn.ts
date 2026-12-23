import { fixtures } from "../lib/kb/fixtures/index.ts";
import type { Answer } from "../lib/kb/types.ts";

/** The day a company's questions were last recorded, which is the date most of its recorded answers are for. A new live run moves it. */
export const recordedOn = (tenant: string) => fixtures(tenant).answers[0]!.recorded_at.slice(0, 10);

/**
 * A recorded answer, by its question and the day it answers for. With no day it is the one for `today`, or else the newest
 * one, dated `today`, so a story whose clock is stopped reads the same after every new run.
 */
export function recordedAnswer(tenant: string, question: string, today: string, asOf = today): Answer {
  const on = (day: string) => fixtures(tenant).answers.find((e) => e.question === question && e.as_of === day);
  const entry = on(asOf) ?? (asOf === today ? on(recordedOn(tenant)) : undefined);
  if (!entry) throw new Error(`No recorded answer for "${question}" on ${asOf}`);
  return { ...entry.answer, as_of: asOf };
}
