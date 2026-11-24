/**
 * What came back from asking: the answer, or why there isn't one, in words for the
 * person who asked. No React, no fetching.
 */
import type { Result } from "../../lib/kb/client.ts";
import type { Answer } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";

const DEFAULT_WAIT_SECONDS = 60;

export type Failure = {
  why: string;
  /** False when asking again would only fail again. */
  canAskAgain: boolean;
  /** When it happened (epoch ms), and how long to wait from then before asking again. */
  at: number;
  waitSeconds: number;
};

export type Outcome = { answer: Answer; failure?: undefined } | { failure: Failure; answer?: undefined };

/** `reply` is null when the connection was lost. */
export function outcomeOf(reply: Result<Answer> | null, at: number): Outcome {
  const failed = (why: string, rest: Partial<Failure> = {}): Outcome => ({
    failure: { why, canAskAgain: true, at, waitSeconds: 0, ...rest },
  });
  if (!reply) return failed("The connection to Canon was lost.");
  if (reply.ok) {
    if (isAnswer(reply.data)) return { answer: reply.data };
    return failed("What came back wasn't an answer from Canon.", { canAskAgain: false });
  }
  if (reply.state === "rate_limited") {
    const waitSeconds = reply.retry_after_seconds ?? DEFAULT_WAIT_SECONDS;
    return failed("Too many requests came from this address in the last minute.", { waitSeconds });
  }
  if (reply.state === "server_error" || reply.status >= 500) return failed("Something went wrong on Canon's side.");
  // Not one Canon has words for here, so the API's own are all there is to say.
  const why = typeof reply.error === "string" && reply.error ? reply.error : "Canon gave no reason.";
  return failed(why, { canAskAgain: false });
}

/** A reply can say OK and not be Canon's, such as a Wi-Fi sign-in page. */
function isAnswer(data: Partial<Answer> | null): data is Answer {
  return Array.isArray(data?.citations);
}

/** What "Copy for a human" puts on the clipboard for a question that got no answer. */
export function failureHandoff(question: string, asOf: string, why: string): string {
  return `Question: ${question}\nAs of: ${longDate(asOf)}\nWhat happened: ${why}`;
}

/** "in 1 second", "in 42 seconds". */
export function inSeconds(seconds: number): string {
  return seconds === 1 ? "in 1 second" : `in ${seconds} seconds`;
}
