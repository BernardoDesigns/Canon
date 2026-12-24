/**
 * What the Documents page says (docs/specs/documents-page.md): how each document stands, in words, and what the company
 * has altogether. No React, no fetching. The types are the server's own.
 */
import type { RefusedReason, Setup, SetupDocument } from "../../engine/setup-state.ts";

export type { Setup, SetupDocument };
export const isSetup = (data: unknown): data is Setup => typeof (data as Setup | null)?.state === "string" && Array.isArray((data as Setup).documents);
/** A folder is never sent, so the server has no word for it. */
export type Refused = { name: string; reason: RefusedReason | "folder" };

/** The server's own limits, which a test keeps the same. */
export const MAX_DOCUMENTS = 10;
export const MAX_DROP_MB = 50;

export const TOO_MUCH = `That is more than ${MAX_DROP_MB} MB at once. Nothing was added.`;

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const documentsOf = (n: number) => count(n, "document");

export const isBusy = (setup: Setup) => setup.state === "reading" || setup.state === "comparing";
const isDone = (doc: SetupDocument) => doc.state === "read" || doc.state === "not-read";
export const doneOf = (setup: Setup) => setup.documents.filter(isDone).length;

/** Why a file wasn't taken, as the end of a sentence that starts with its name. */
export const REFUSED: Record<Refused["reason"], string> = {
  "too-big": "is over 5 MB",
  "too-many": `didn't fit, ${MAX_DOCUMENTS} is the most`,
  unsupported: "is not a PDF, Word, web page or Markdown file",
  "already-added": "is already here",
  folder: "is a folder. Drop the files in it",
};

/** Why a document has no rules. The two about money are said for the whole company, so a row with one only waits. */
const UNREAD: Record<Exclude<NonNullable<SetupDocument["reason"]>, "setup-budget" | "daily-budget" | "budget">, string> = {
  pictures: "A picture of a page, with no words to quote",
  damaged: "The file is damaged, or takes too long to open",
  locked: "Locked with a password",
  empty: "No words in it",
  "too-long": "Too long, about 10 pages is the most",
  unsupported: "Not a kind of file Canon reads",
  "no-rules": "No rules found in it",
  "not-read": "Canon couldn't make sense of it",
  failed: "Canon couldn't reach the model",
};

/** "a, b and c" */
const list = (items: (string | number)[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

export type Row = { mark: "waiting" | "reading" | "read" | "disagrees" | "not-read"; line: string; more: string[] };

/** How one document stands: a line for its mark, and what else there is to know about it. */
export function rowOf(doc: SetupDocument): Row {
  if (doc.state === "waiting") return { mark: "waiting", line: "Waiting", more: [] };
  if (doc.state === "reading") return { mark: "reading", line: "Reading", more: [] };
  const { rules, older, gone, left_out, picture_pages: pages } = doc;
  const more = [
    left_out > 0 && `${left_out} ${rules ? "more " : ""}${left_out === 1 ? "was left out, because its words weren't" : "were left out, because their words weren't"} found in the document exactly`,
    // A document of pictures only has said so already.
    doc.reason !== "pictures" && pages.length > 0 && (pages.length === 1 ? `Page ${pages[0]} is a picture, so it wasn't read` : `Pages ${list(pages)} are pictures, so they weren't read`),
  ].filter((line) => line !== false);
  if (doc.state === "not-read") return { mark: "not-read", line: UNREAD[doc.reason as keyof typeof UNREAD] ?? UNREAD["not-read"], more };

  const mark = doc.disagrees_with.length ? "disagrees" : "read";
  if (doc.disagrees_with.length) more.unshift(`Disagrees with ${list(doc.disagrees_with)}`);
  if (older === rules) return { mark, line: `${count(older, "older wording")}, kept for past dates`, more };
  if (gone) more.unshift(`${gone} ${gone === 1 ? "is" : "are"} no longer in force`);
  if (older) more.unshift(older === 1 ? "1 is an older wording, kept for past dates" : `${older} are older wordings, kept for past dates`);
  return { mark, line: count(rules, "rule"), more };
}

/** What Canon can answer from today, or null when that is nothing. Older wordings and rules that are over aren't counted. */
export function readLine({ state, answers, documents }: Setup): string | null {
  const read = documents.filter((doc) => doc.state === "read");
  if (state !== "ready" || !answers || !read.length) return null;
  return `${documentsOf(read.length)} read, ${count(read.reduce((sum, doc) => sum + doc.rules - doc.older - doc.gone, 0), "rule")}.`;
}

/** Everything was tried and nothing gave a rule. */
export const gaveNothing = ({ state, documents }: Setup) => state === "ready" && documents.every((doc) => doc.state === "not-read" && doc.reason !== "failed");

/** Whether more documents can be added now: there is room, and money left in this setup to read them. */
export const hasRoom = (setup: Setup) =>
  !isBusy(setup) && setup.documents.length < MAX_DOCUMENTS && setup.not_compared?.reason !== "setup-budget" && setup.documents.every((doc) => doc.reason !== "setup-budget");

/** The day the model read the samples, as a person writes it. */
const onDay = (day: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(day));

/** The line under the page's title. */
export function introOf(setup: Setup): string {
  if (setup.samples) return `Made-up documents from Larkspur Climbing, a climbing gym. Canon read them on ${onDay(setup.samples)}, and saved what it found.`;
  if (!setup.documents.length) return "Canon has nothing to answer from yet. Give it documents, and it answers only from what they say.";
  if (isBusy(setup)) return "You can leave this page. Canon keeps reading.";
  if (gaveNothing(setup) || !setup.answers || setup.state === "failed") return "";
  return `What Canon answers from.${hasRoom(setup) ? " Add a newer version any time, and the old wording is kept." : ""}`;
}

/** What is going on, for the progress bar. */
export type Progress = { label: string; value?: number; max?: number };
export function progressOf(setup: Setup): Progress | null {
  if (setup.samples && isBusy(setup)) return addingOf();
  if (setup.state === "comparing") return { label: "Comparing your documents" };
  if (setup.state !== "reading") return null;
  const [value, max] = [doneOf(setup), setup.documents.length];
  if (!max) return { label: "Reading your documents" };
  return { label: `Reading your documents, ${value} of ${max} done`, value, max };
}

const ADDING = "Adding the sample documents";
/** The samples while their results show one by one: the first `done` as they are, the rest still waiting. */
export const fillingIn = (setup: Setup, done: number): Setup => ({
  ...setup,
  state: "reading",
  documents: setup.documents.map((doc, i) => (i < done ? doc : { ...doc, state: "waiting" })),
});
/** Without a count until the server has answered. */
export const addingOf = (done?: number, max?: number): Progress => (done === undefined ? { label: ADDING } : { label: `${ADDING}, ${done} of ${max} done`, value: done, max });

/** When the day's $2 starts again, in the owner's time: midnight UTC, which is 7 PM in New York, or 8 PM in summer. */
export function moneyBack(now: Date): string {
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return `${new Intl.DateTimeFormat("en-US", { hour: "numeric", timeZone: "America/New_York" }).format(midnight).replace(/\s/, " ")} Eastern`;
}

/** True on any day it is read, also the next morning. */
const newMoney = (now: Date) => `Canon gets a new $2 every day at ${moneyBack(now)}.`;

const SPENT = "This company has used the 50¢ it may spend.";

/** Everything that wasn't done, as sentences for one warning, and the one button that helps. Null when all of it was. */
export function leftOver(setup: Setup, now: Date): { lines: string[]; action: "Read the rest" | "Try again" | null } | null {
  if (isBusy(setup)) return null;
  const { documents, not_compared, answers } = setup;
  const waits = (reason: SetupDocument["reason"]) => documents.filter((doc) => doc.state === "waiting" && doc.reason === reason).length;
  const [setupOut, dayOut, stopped] = [waits("setup-budget"), waits("daily-budget"), waits(null)];
  const failed = documents.filter((doc) => doc.reason === "failed").length;
  const read = documents.filter((doc) => doc.state === "read").length;
  // Stopped after the reading, so nothing waits and yet there is nothing to answer from.
  const unfinished = setup.state === "ready" && !answers && read > 0 && !not_compared;
  const were = (n: number) => `${documentsOf(n)} ${n === 1 ? "wasn't" : "weren't"} read`;
  const lines = [
    setupOut && `${were(setupOut)}. ${SPENT} Start over with fewer or shorter ones.`,
    dayOut && `${were(dayOut)}, because Canon had used its $2 for the day. ${newMoney(now)}`,
    stopped && `${documentsOf(stopped)} ${stopped === 1 ? "is" : "are"} still waiting.`,
    unfinished && `Canon read ${documentsOf(read)} but was stopped before it could use ${read === 1 ? "it" : "them"}.`,
    failed && `Canon couldn't reach the model for ${documentsOf(failed)}.`,
    not_compared && "Your documents weren't compared, so Canon can't say yet where they disagree.",
    not_compared?.reason === "setup-budget" && !setupOut && SPENT,
    not_compared?.reason === "daily-budget" && !dayOut && `Canon had used its $2 for the day. ${newMoney(now)}`,
    setup.state === "failed" && `Canon read your documents but couldn't use them.${answers ? " Answers still come from before." : ""}`,
  ].filter((line) => typeof line === "string");
  if (!lines.length) return null;
  const again = failed || unfinished || setup.state === "failed" || (not_compared && not_compared.reason !== "setup-budget");
  return { lines, action: dayOut || stopped ? "Read the rest" : again ? "Try again" : null };
}

/** What Canon answers from, in one string that changes when an answer could. */
export const heldBy = ({ state, answers, documents, not_compared }: Setup) => (documents.length ? JSON.stringify([state === "failed", answers, documents.filter((doc) => doc.rules), not_compared]) : "");
