/**
 * The Wiki page's plain logic (docs/specs/s2b-wiki-page.md): the rules by policy, what a search
 * finds and marks, and how counts are worded. No React, no fetching.
 */
import type { WikiRule } from "../../lib/kb/types.ts";
import { sentences } from "../clause/clause.ts";

/** Where a rule with no policy is listed, so that no rule in force is left off the page. */
export const NO_POLICY = "Other rules";

export type Policy = { name: string; rules: WikiRule[] };

/** The policies by name, each with its rules in the order they came. */
export function policiesOf(rules: WikiRule[]): Policy[] {
  const byName = new Map<string, WikiRule[]>();
  for (const rule of rules) {
    const name = rule.policy ?? NO_POLICY;
    byName.set(name, [...(byName.get(name) ?? []), rule]);
  }
  return [...byName].map(([name, held]) => ({ name, rules: held })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Lower case, with a phone keyboard's curly apostrophe as a straight one. It stays as long as `text`. */
const folded = (text: string) => text.toLowerCase().replaceAll("’", "'");

export const mentions = (text: string, query: string) => folded(text).includes(folded(query));

/** Whether the title or the plain words mention it. Their `[Unverified]` and `[Inference]` labels are not words of the rule. */
export const inWords = (rule: WikiRule, query: string) =>
  mentions(rule.title, query) || mentions(sentences(rule.summary).map(({ text }) => text).join(""), query);

export const found = (rule: WikiRule, query: string) => inWords(rule, query) || mentions(rule.quote, query);

/** `text` cut at every place it mentions `query`: the pieces at odd positions are the matches. */
export function pieces(text: string, query: string): string[] {
  const [haystack, needle] = [folded(text), folded(query)];
  const out: string[] = [];
  let from = 0;
  for (let at = needle ? haystack.indexOf(needle) : -1; at >= 0; at = haystack.indexOf(needle, from)) {
    out.push(text.slice(from, at), text.slice(at, at + needle.length));
    from = at + needle.length;
  }
  return [...out, text.slice(from)];
}

export const countOfRules = (n: number) => (n === 0 ? "no rules" : n === 1 ? "1 rule" : `${n} rules`);

export const countOfMatches = (n: number) => (n === 0 ? "no matches" : n === 1 ? "1 match" : `${n} matches`);

export const noMention = (query: string) => `No rule mentions “${query}”`;

export function matchMessage(n: number, query: string): string {
  if (n === 0) return noMention(query);
  return n === 1 ? `1 rule matches “${query}”` : `${n} rules match “${query}”`;
}

/** The line under the page's title. A company with no rules has the empty state instead. */
export function knownText(company: string, policies: number, rules: number): string {
  const held = policies === 1 ? "1 policy" : `${policies} policies`;
  return `What Canon knows about ${company}: ${held}, ${countOfRules(rules)} in force.`;
}
