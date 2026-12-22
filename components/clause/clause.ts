/**
 * What the clause page and the quotes that open it say (docs/specs/s1b-clause-page.md):
 * names, addresses and the plain words. No React, no fetching.
 */
import type { ClauseView, ConflictKind } from "../../lib/kb/types.ts";
import { clauseName, longDate } from "../answer/answer.ts";

/** The tag on a disagreement, and what it means (docs/specs/c2-conflict-badge.md). None of them says which source is right. */
export const CONFLICT_READING: Record<ConflictKind, { tag: string; means: string }> = {
  contradiction: { tag: "Real conflict", means: "Both sources are current, and they can't both be right." },
  superseded: { tag: "May be out of date", means: "One of these sources looks out of date." },
  "two-views": { tag: "Both may be right", means: "They seem to cover different cases." },
};

/** "halden-goods/clauses/returns-window@v2" as "returns-window@v2". */
export const nameOf = (id: string) => id.split("/clauses/")[1] ?? id;

/** A press of a link that a person means to follow here: not one that asks for a new tab or window. */
export const plainPress = (e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

/** The page of the clause called `name` (`returns-window@v2`). */
export const clausePath = (company: string, name: string) => `/${encodeURIComponent(company)}/clauses/${encodeURIComponent(name)}`;

/** The page of one clause of a company, by its id. */
export const clauseHref = (company: string, clauseId: string) => clausePath(company, nameOf(clauseId));

/** "Returns window, version 2": the wiki's own title when the answer brought it, otherwise made from the id. */
export function quoteName(id: string, titles: Record<string, string> | undefined): string {
  const title = titles?.[id];
  return title ? `${title}, version ${id.split("@v")[1] ?? 1}` : clauseName(id);
}

/** "March 1, 2026 to June 30, 2026", or "In force since March 1, 2026". */
export const datesOf = ({ effective_from: from, effective_to: to }: Pick<ClauseView, "effective_from" | "effective_to">) =>
  to ? `${longDate(from)} to ${longDate(to)}` : `In force since ${longDate(from)}`;

/** The plain words, cut where `[Unverified]` or `[Inference]` stands, so that each can be a label before its sentence. */
export function sentences(summary: string): { label: string | null; text: string }[] {
  const parts = summary.split(/\[(Unverified|Inference)\]\s*/);
  const out = [{ label: null as string | null, text: parts[0]! }];
  for (let i = 1; i < parts.length; i += 2) out.push({ label: parts[i]!, text: parts[i + 1]! });
  return out.filter((part) => part.text.trim());
}
