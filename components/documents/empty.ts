/**
 * What the pages of a person's own company say while there is nothing to answer from (docs/specs/empty-pages.md), and which
 * documents a handed-over question names. No React.
 */
import type { Action } from "../shell/EmptyState.tsx";
import { documentsOf, isBusy, type Setup } from "./documents.ts";

/** The pages that show what the documents gave. */
export type Filled = "ask" | "wiki" | "review";

const WORDS: Record<Filled, Record<"none" | "reading" | "unusable", string>> = {
  ask: {
    none: "No documents yet, so there is nothing to answer from.",
    reading: "Canon is still reading your documents. You can ask when it is done.",
    unusable: "Canon can't use your documents yet, so there is nothing to answer from.",
  },
  wiki: {
    none: "No documents yet, so there are no rules to browse.",
    reading: "Canon is still reading your documents. Its rules show here when it is done.",
    unusable: "Canon can't use your documents yet, so there is nothing here.",
  },
  review: {
    none: "No documents yet, so nothing is open.",
    reading: "Canon is still reading your documents. What they don't settle shows here when it is done.",
    unusable: "Canon can't use your documents yet, so there is nothing here.",
  },
};
const ACTIONS: Record<"none" | "reading" | "unusable", Omit<Action, "href">> = {
  none: { label: "Add documents" },
  reading: { label: "See how far it is", quiet: true },
  unusable: { label: "Go to Documents" },
};

/** Why a page has nothing to show and the way on, or null when Canon can answer, also while it reads newer documents. */
export function emptyFor(section: Filled, setup: Setup): { note: string; action: Omit<Action, "href"> } | null {
  if (setup.answers) return null;
  const why = isBusy(setup) ? "reading" : setup.documents.length ? "unusable" : "none";
  return { note: WORDS[section][why], action: ACTIONS[why] };
}

/** The documents Canon can't speak for, in a sentence, or null with none. One with no rules in it was read. */
export function unreadLine(setup: Setup): string | null {
  const names = setup.documents
    .filter(({ state, reason }) => (state === "not-read" && reason !== "no-rules") || (state === "waiting" && (reason === "setup-budget" || reason === "daily-budget")))
    .map((doc) => doc.name);
  if (!names.length) return null;
  const which = names.length > 2 ? documentsOf(names.length) : names.join(" and ");
  return `${which} couldn't be read, so Canon can't say what's in ${names.length === 1 ? "it" : "them"}.`;
}

/** What the sample documents answer, disagree on and don't cover, in that order. */
export const SAMPLE_QUESTIONS = ["Can I bring a guest for free?", "How much notice do I need to cancel?", "Can I bring my dog?"];
