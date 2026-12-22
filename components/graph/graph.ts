/**
 * What the lanes of one policy hold (docs/specs/s3-graph-view.md): its pages and the links between
 * them, worked out from the Wiki's list of rules in force. No React, no fetching.
 */
import type { WikiRule } from "../../lib/kb/types.ts";
import { sectionHref } from "../shell/sections.ts";
import { NO_POLICY } from "../wiki/wiki.ts";

/** In the order a page's links are listed. */
const KINDS = ["Quoted from", "Part of", "Replaces", "Sources disagree", "Tied together by Canon", "Named in the plain words"] as const;
export type Kind = (typeof KINDS)[number];

/** Whether Canon made the link on its own. A quote or the wiki's own record backs every other kind. */
export const byCanon = (kind: Kind) => kind === "Tied together by Canon" || kind === "Named in the plain words";

/** A page in a lane or in a list of links. A rule also has the id its clause page opens by. */
export type Page = { id: string; name: string; rule?: string };
export type Link = { from: string; to: string; kind: Kind };
export type Lanes = { sources: Page[]; rules: Page[]; policy: Page; canon: Page[]; links: Link[]; pages: Map<string, Page> };

const wikiAt = (company: string, path: string, policy: string) => `${sectionHref(company, "wiki")}${path}?policy=${encodeURIComponent(policy)}`;
export const graphHref = (company: string, policy: string) => wikiAt(company, "/graph", policy);
export const wikiPolicyHref = (company: string, policy: string) => wikiAt(company, "", policy);

/**
 * Whether `rule`'s plain words name `other`. A title counts inside a sentence only: at the start of one,
 * words like "Production access" are just how the sentence begins. A longer title that holds it is not it.
 */
function names(rule: WikiRule, other: WikiRule, all: WikiRule[]): boolean {
  const words = all
    .filter(({ title }) => title !== other.title && title.includes(other.title))
    .reduce((text, { title }) => text.replaceAll(title, "…"), rule.summary);
  return words.split(other.title).slice(0, -1).some((_, i, before) => !/(^|[.!?\]])\s*$/.test(before.slice(0, i + 1).join(other.title)));
}

export function lanesOf(all: WikiRule[], name: string): Lanes {
  const held = all.filter((rule) => (rule.policy ?? NO_POLICY) === name);
  const pages = new Map<string, Page>();
  const page = (entry: Page) => {
    if (!pages.has(entry.id)) pages.set(entry.id, entry);
    return pages.get(entry.id)!;
  };
  const rulePage = ({ id, title }: { id: string; title: string }) => page({ id, name: title, rule: id });

  const policy = page({ id: `policy:${name}`, name });
  const rules = held.map(rulePage);
  const sources = new Set<Page>();
  const canon = new Set<Page>();
  const links: Link[] = [];
  /** One link of a kind between two pages, whichever of them it was found from. */
  const link = (from: Page, to: Page, kind: Kind) => {
    const same = (l: Link) => l.kind === kind && [l.from, l.to].includes(from.id) && [l.from, l.to].includes(to.id);
    if (!links.some(same)) links.push({ from: from.id, to: to.id, kind });
  };

  for (const rule of held) {
    const me = rulePage(rule);
    for (const { path, title } of rule.sources) {
      const source = page({ id: `source:${path}`, name: title });
      sources.add(source);
      link(source, me, "Quoted from");
    }
    link(me, policy, "Part of");
    if (rule.other?.relation === "older") link(me, page({ id: rule.other.id, name: `${rule.other.title}, version ${rule.other.version}`, rule: rule.other.id }), "Replaces");
    if (rule.other?.relation === "disagrees") link(me, rulePage(rule.other), "Sources disagree");
    for (const { id, title } of rule.topics) {
      const topic = page({ id, name: title });
      canon.add(topic);
      link(me, topic, "Tied together by Canon");
    }
  }
  for (const rule of all) {
    for (const other of all) {
      if (rule === other || !(held.includes(rule) || held.includes(other)) || !names(rule, other, all)) continue;
      const [from, to] = [rulePage(rule), rulePage(other)];
      for (const outside of [from, to]) if (!rules.includes(outside)) canon.add(outside);
      link(from, to, "Named in the plain words");
    }
  }
  return { sources: [...sources], rules, policy, canon: [...canon], links, pages };
}

/** Every link of one page, each with the page at its other end. */
export function linksOf({ links, pages }: Lanes, id: string): { kind: Kind; page: Page }[] {
  return links
    .filter(({ from, to }) => from === id || to === id)
    .map(({ from, to, kind }) => ({ kind, page: pages.get(from === id ? to : from)! }))
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
}

export const countOfLinks = (n: number) => (n === 1 ? "1 link" : `${n} links`);
