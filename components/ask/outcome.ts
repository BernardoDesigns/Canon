/**
 * What came back from asking: the answer, or why there isn't one, in words for the
 * person who asked. No React, no fetching.
 */
import type { Result } from "../../lib/kb/client.ts";
import type { ApiError, AskInput, TitledAnswer } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";

const DEFAULT_WAIT_SECONDS = 60;
const DAY_MS = 86_400_000;
const LOST = "The connection to Canon was lost.";
const SERVER_ERROR = "Something went wrong on Canon's side.";
const NOT_UNDERSTOOD = "Canon got a reply it didn't understand.";
const MAY_COUNT = "This attempt may still count as a question.";
/**
 * What the live page adds to a failure that has no answer, about whether the attempt used a question.
 * Only a server error in Canon's own words knows: the gate gives the question back before it replies. A lost
 * connection, a reply that isn't Canon's and a 5xx that isn't Canon's (a host's timeout) are not known, so they say "may".
 */
const USED: Record<string, string> = {
  [SERVER_ERROR]: "This attempt didn't use up a question.",
  [LOST]: "If Canon had already answered, it may still count.",
  [NOT_UNDERSTOOD]: MAY_COUNT,
};

/** Every state Canon's API replies with. A new one doesn't compile until it is listed here. */
const CANON_STATES: Record<ApiError["state"], true> = {
  rate_limited: true,
  signed_out: true,
  not_allowed: true,
  unknown_tenant: true,
  limit_reached: true,
  budget_spent: true,
  live_unavailable: true,
  not_reviewer: true,
  review_local_only: true,
  demo_readonly: true,
  documents_local_only: true,
  not_your_company: true,
  review_not_yet: true,
  no_documents: true,
  still_reading: true,
  busy: true,
  too_big: true,
  bad_request: true,
  not_found: true,
  server_error: true,
};

export type Failure = {
  why: string;
  /** False when asking again would only fail again. */
  canAskAgain: boolean;
  /** When it happened (epoch ms), and how long to wait from then before asking again. */
  at: number;
  waitSeconds: number;
  /** Nothing more can be asked, so reloading the page is all that's left. */
  ended?: true;
  /** Canon's own reply said the session is over, or the account is not on the list. The page then asks for a sign-in. */
  signIn?: "signed_out" | "not_allowed";
  /** A person's own company has nothing to answer from any more, or not yet. No model was called. */
  notYet?: true;
  /** No question can be asked for now, whichever it is: the title of the message that says so at the box, in place of a card. */
  limit?: string;
  /** Canon's daily limit was reached: the moment (epoch ms) the next UTC day starts, which the message names. */
  resetsAt?: number;
  /** And when questions can be asked again on this device's clock, which a wrong clock moves away from `resetsAt`. */
  liftsAt?: number;
  /** When the reply came, on the browser's own timer (`performance.now()`), which no clock setting moves. Set only with a wait. */
  heardAt?: number;
};

/**
 * Whether the daily limit has lifted: the device's clock reached `liftsAt`, or the wait the server gave has passed on the
 * timer, which a clock corrected meanwhile can't hold back. The timer can pause when a computer sleeps, so the clock stays.
 */
export function limitLifted(failure: Failure, now = Date.now(), timer = performance.now()): boolean {
  // One with no end known lasts until the page looks again.
  if (failure.limit && !failure.resetsAt) return false;
  const reached = now >= (failure.liftsAt ?? 0);
  return reached || (failure.heardAt !== undefined && timer - failure.heardAt >= (failure.liftsAt ?? 0) - failure.at);
}

/**
 * The server's time (epoch ms), as far as a failure can tell: the device's, less the clock's error that the reply showed
 * (`liftsAt` less `resetsAt`, which is 0 with no usable wait). A clock corrected after the reply makes that error out of date.
 */
export function serverNow(failure: Failure, now = Date.now()): number {
  return now - ((failure.liftsAt ?? 0) - (failure.resetsAt ?? 0));
}

export type Outcome = { answer: TitledAnswer; failure?: undefined } | { failure: Failure; answer?: undefined };

/** `reply` is null when the connection was lost. */
export function outcomeOf(reply: Result<TitledAnswer> | null, at: number, failureFor: FailureOf = failureOf): Outcome {
  return reply?.ok && isAnswer(reply.data) ? { answer: reply.data } : { failure: failureFor(reply, at) };
}

export type FailureOf = (reply: Result<unknown> | null, at: number, input?: AskInput) => Failure;

/** Why a reply is no use: there was none (null), it failed, or it isn't what was asked for. */
export function failureOf(reply: Result<unknown> | null, at: number): Failure {
  const failed = (why: string, rest: Partial<Failure> = {}): Failure => ({ why, canAskAgain: true, at, waitSeconds: 0, ...rest });
  if (!reply) return failed(LOST);
  if (reply.ok) return failed(NOT_UNDERSTOOD, { canAskAgain: false });
  const fromCanon = isCanonError(reply);
  // Canon's own 429s say which limit it was. A host's don't.
  if (reply.state === "rate_limited" || (reply.status === 429 && !fromCanon)) {
    const given = Math.ceil(Number(reply.retry_after_seconds));
    const why = "Too many requests came from your network in the last minute. Other people on it count too.";
    return failed(why, { waitSeconds: given > 0 ? given : DEFAULT_WAIT_SECONDS });
  }
  if (reply.state === "server_error" || reply.status >= 500) return failed(SERVER_ERROR);
  const signIn = fromCanon && (reply.state === "signed_out" || reply.state === "not_allowed") ? { signIn: reply.state } : {};
  const notYet = fromCanon && (reply.state === "no_documents" || reply.state === "still_reading") ? { notYet: true as const } : {};
  return failed(fromCanon ? oneSentence(reply.error) : NOT_UNDERSTOOD, { canAskAgain: false, ...signIn, ...notYet });
}

/** The states that stop every question, each with the title of its message. All but `live_unavailable` lift at the next midnight UTC. */
export type Limits = Partial<Record<ApiError["state"], string>>;
const LIMITS: Limits = { limit_reached: "You've asked today's 25 questions." };

/**
 * Why a reply is no use, as the live Ask page says it: whether the attempt used one of the day's
 * questions, where that is known and "may" where it isn't, and the daily limit with its time.
 * Pages that can't use up a question say none of this, and give `failureOf` to `useAsk`.
 */
export function liveFailureOf(reply: Result<unknown> | null, at: number, limits: Limits = LIMITS): Failure {
  const failure = failureOf(reply, at);
  const title = reply && !reply.ok && isCanonError(reply) && limits[reply.state];
  if (title && reply.state === "live_unavailable") return { ...failure, limit: title, why: title, canAskAgain: false };
  if (title) {
    // The server says how long the limit lasts, which holds on a clock that is wrong. The time shown is the
    // midnight UTC nearest to when that is on this device's clock, which is the right one only while the clock is less
    // than 12 hours wrong (the time of day stays right whatever the error). With no usable wait, the device's own next midnight.
    const wait = reply.retry_after_seconds;
    const usable = typeof wait === "number" && wait > 0 && wait <= DAY_MS / 1000;
    const liftsAt = usable ? at + wait * 1000 : (Math.floor(at / DAY_MS) + 1) * DAY_MS;
    const resetsAt = usable ? Math.round(liftsAt / DAY_MS) * DAY_MS : liftsAt;
    // `heardAt` starts a second count of the wait that a clock set right or wrong can't move.
    const limit: Failure = { ...failure, limit: title, resetsAt, liftsAt, ...(usable ? { heardAt: performance.now() } : {}) };
    return { ...limit, why: limitMessage(limit, serverNow(limit, at)).join(" ") };
  }
  const notCanons = reply && !reply.ok && !isCanonError(reply);
  const used = failure.why === SERVER_ERROR && notCanons ? MAY_COUNT : USED[failure.why];
  if (!used) return failure;
  // A reply that isn't Canon's can't be asked again: reloading the page is what is left, and it keeps the question.
  return { ...failure, why: `${failure.why} ${used}`, ...(failure.canAskAgain ? {} : { ended: true as const }) };
}

/**
 * The daily limit's message as its title, when it lifts and what happens to the question, with the time in the reader's own time zone, and
 * "tomorrow" when that time falls on the reader's next calendar day as of `now`. Days are compared by
 * Intl in the zone, never by adding 24 hours, so a clock change can't move them.
 */
export function limitMessage({ limit = "", resetsAt }: Pick<Failure, "limit" | "resetsAt">, now: number, timeZone?: string): [title: string, when?: string, stays?: string] {
  if (!resetsAt) return [limit];
  const day = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  // Newer engines put a narrow no-break space before AM and PM.
  const time = new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone }).format(resetsAt).replace(/\s/g, " ");
  const when = day(resetsAt) > day(now) ? `tomorrow at ${time}` : `at ${time}`;
  return [limit, `You can ask again ${when} your time (midnight UTC).`, "Your question stays here until then."];
}

/** Whether it has the parts the answer card takes apart. A Wi-Fi sign-in page also says OK. */
function isAnswer(data: Partial<TitledAnswer> | null | undefined): data is TitledAnswer {
  const isObject = (part: unknown) => typeof part === "object" && part !== null && !Array.isArray(part);
  return Array.isArray(data?.citations) && Array.isArray(data.conflicts) && isObject(data.grounding) && isObject(data.usage);
}

/** Whether Canon itself said it failed. Without that, what was sent may have arrived: the reply was lost, or came from something in between. */
export const canonSaidNo = (reply: Result<unknown> | null): boolean => reply !== null && !reply.ok && isCanonError(reply);

/** Whether the API itself said it. A reply can come from something in between, and hold anything. */
function isCanonError({ status, state, error }: { status: number } & ApiError): boolean {
  if (typeof state !== "string" || !Object.hasOwn(CANON_STATES, state)) return false;
  // The API client's own words, when what came back wasn't JSON.
  if (error === `Unexpected response (${status})`) return false;
  return typeof error === "string" && error.trim() !== "";
}

/** The first sentence, or all of it if none ends. A full stop inside "v1.2", "e.g." or an address doesn't end one. */
function oneSentence(text: string): string {
  return /^.*?(?<!\.[a-z])[.!?](?=\s|$)/is.exec(text.trim())?.[0] ?? text;
}

/** What "Copy for a person" puts on the clipboard for a question that got no answer. */
export function failureHandoff(question: string, asOf: string, why: string): string {
  return `Question: ${question}\nAs of: ${longDate(asOf)}\nWhat happened: ${why}`;
}

/** "in 1 second", "in 42 seconds". */
export function inSeconds(seconds: number): string {
  return seconds === 1 ? "in 1 second" : `in ${seconds} seconds`;
}
