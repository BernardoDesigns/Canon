/**
 * What the Graph view of one policy holds (docs/specs/s3c-graph-table.md): its pages and the links between
 * them, worked out from the Wiki's list of rules in force. No React, no fetching.
 */
import type { WikiRule } from "../../lib/kb/types.ts";
import { sectionHref } from "../shell/sections.ts";
import { NO_POLICY } from "../wiki/wiki.ts";

/** In the order a page's links are listed. */
const KINDS = ["Quoted from", "Part of", "Replaces", "Sources disagree", "Tied together by Canon", "Named in the plain words"] as const;
export type Kind = (typeof KINDS)[number];

/** What a link is called when it is read from the rule it points to, where that differs. */
const FROM_THE_OTHER_END: Partial<Record<Kind, string>> = { "Named in the plain words": "Named by" };

/** Whether the link is Canon's own. A quote backs "Quoted from" and no other kind. */
export const byCanon = (kind: Kind) => kind !== "Quoted from";

/** A page a rule links to, or a rule. A rule also has the id its clause page opens by. */
export type Page = { id: string; name: string; rule?: string };
/** `kind` reads from `from` to `to`: a rule is quoted from a source, is part of a policy. `both`: each names the other. */
export type Link = { from: string; to: string; kind: Kind; both?: boolean };
/** `sources` and `related` are the table's columns, after the rules themselves. */
export type Graph = { sources: Page[]; related: Page[]; links: Link[]; pages: Map<string, Page> };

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

export function graphOf(all: WikiRule[], name: string): Graph {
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
  const related = new Set<Page>();
  const links: Link[] = [];
  /** The page of a rule a link reaches. One of another policy is something the policy relates to. */
  const reached = (rule: { id: string; title: string }) => {
    const it = rulePage(rule);
    if (!rules.includes(it)) related.add(it);
    return it;
  };
  /** One link of a kind between two pages, whichever of them it was found from: one link, however many ways. */
  const link = (from: Page, to: Page, kind: Kind) => {
    const had = links.find((l) => l.kind === kind && [l.from, l.to].includes(from.id) && [l.from, l.to].includes(to.id));
    if (!had) links.push({ from: from.id, to: to.id, kind });
    else if (had.from === to.id) had.both = true;
  };

  for (const rule of held) {
    const me = rulePage(rule);
    for (const { path, title } of rule.sources) {
      const source = page({ id: `source:${path}`, name: title });
      sources.add(source);
      link(me, source, "Quoted from");
    }
    link(me, policy, "Part of");
    if (rule.other?.relation === "older") link(me, page({ id: rule.other.id, name: `${rule.other.title}, version ${rule.other.version}`, rule: rule.other.id }), "Replaces");
    if (rule.other?.relation === "disagrees") link(me, reached(rule.other), "Sources disagree");
    for (const { id, title } of rule.topics) {
      const topic = page({ id, name: title });
      related.add(topic);
      link(me, topic, "Tied together by Canon");
    }
  }
  for (const rule of all) {
    for (const other of all) {
      if (rule === other || !(held.includes(rule) || held.includes(other)) || !names(rule, other, all)) continue;
      link(reached(rule), reached(other), "Named in the plain words");
    }
  }
  return { sources: [...sources], related: [...related], links, pages };
}

/** Every link of one page: what it is called from this end, whether it is Canon's, and the page at its other end. */
export function linksOf({ links, pages }: Graph, id: string): { kind: string; canon: boolean; page: Page }[] {
  return links
    .filter(({ from, to }) => from === id || to === id)
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))
    .map(({ from, to, kind, both }) => ({
      kind: from === id || both ? kind : (FROM_THE_OTHER_END[kind] ?? kind),
      canon: byCanon(kind),
      page: pages.get(from === id ? to : from)!,
    }));
}

export const countOfLinks = (n: number) => (n === 1 ? "1 link" : `${n} links`);
