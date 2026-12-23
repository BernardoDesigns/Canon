/** What the Graph view holds (docs/specs/s3c-graph-table.md), checked against the wiki's own pages. */
import { describe, expect, it } from "vitest";
import { byCanon, countOfLinks, graphHref, graphOf, linksOf, wikiPolicyHref } from "../../components/graph/graph.ts";
import { policiesOf } from "../../components/wiki/wiki.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { WikiRule } from "../../lib/kb/types.ts";

const rulesOf = async (tenant: string): Promise<WikiRule[]> => {
  const reply = await fixtureClient(tenant).wiki();
  if (!reply.ok) throw new Error(reply.error);
  return reply.data;
};

describe("the Graph view", () => {
  // The list the page gets has titles where the wiki has links, so the oracle is the wiki's own [[links]] between rules.
  it("says a rule is named in another's plain words exactly where the wiki links them", async () => {
    for (const tenant of FIXTURE_TENANTS) {
      const rules = await rulesOf(tenant);
      const inForce = new Set(rules.map((rule) => rule.id));
      const pair = (a: string, b: string) => [a, b].sort().join(" ");
      const linked = fixtures(tenant).index.pages
        .filter((page) => inForce.has(page.id))
        .flatMap((page) => [...(page.summary ?? "").matchAll(/\[\[([^\]]+)\]\]/g)].filter(([, to]) => inForce.has(to!)).map(([, to]) => pair(page.id, to!)));
      const found = policiesOf(rules)
        .flatMap(({ name }) => graphOf(rules, name).links)
        .filter(({ kind }) => kind === "Named in the plain words")
        .map(({ from, to }) => pair(from, to));
      expect([...new Set(found)].sort(), tenant).toEqual([...new Set(linked)].sort());
    }
  });

  it("holds every rule's sources, its policy and its topics, and nothing of another company", async () => {
    for (const tenant of FIXTURE_TENANTS) {
      const rules = await rulesOf(tenant);
      for (const { name, rules: held } of policiesOf(rules)) {
        const graph = graphOf(rules, name);
        expect(graph.sources.map((page) => page.name).sort()).toEqual([...new Set(held.flatMap((rule) => rule.sources.map((s) => s.title)))].sort());
        for (const rule of held) {
          expect(graph.pages.get(rule.id)!.name).toBe(rule.title);
          const kinds = linksOf(graph, rule.id);
          expect(kinds.filter(({ kind }) => kind === "Part of").map(({ page }) => page.name)).toEqual([name]);
          expect(kinds.filter(({ kind }) => kind === "Tied together by Canon").map(({ page }) => page.id)).toEqual(rule.topics.map((t) => t.id));
        }
        for (const id of graph.pages.keys()) expect(id.startsWith("policy:") || id.startsWith("source:raw/" + tenant) || id.startsWith(`${tenant}/`), id).toBe(true);
      }
    }
  });

  it("says what a link is from the end it is read from", async () => {
    const graph = graphOf(await rulesOf("halden-goods"), "Returns");
    const kindsAt = (name: string) => new Set(linksOf(graph, [...graph.pages.values()].find((page) => page.name === name)!.id).map(({ kind }) => kind as string));
    expect(kindsAt("Return window for orders delivered before March 1, 2026")).toContain("Named by");
    expect(kindsAt("Return window")).toContain("Named in the plain words");
  });

  it("lists a disagreement once for each side, and the person's answer that settles it once", async () => {
    const graph = graphOf(await rulesOf("halden-goods"), "Refunds");
    const [answer, shipping, terms] = ["answer", "shipping", "terms"].map((side) => `halden-goods/clauses/refund-timing-${side}@v1`);
    const pairs = graph.links.filter(({ kind }) => kind === "Sources disagree").map(({ from, to }) => [from, to].sort());
    expect(pairs.toSorted()).toEqual([[answer, shipping], [shipping, terms]]);
    // The answer's rule is tied to the topic. The documents' rules are not.
    expect(graph.related.map(({ name }) => name)).toEqual(["Getting money back"]);
  });

  it("marks sources disagree on the same rules the Wiki does", async () => {
    for (const tenant of FIXTURE_TENANTS) {
      for (const rule of await rulesOf(tenant)) expect(rule.conflict !== null, rule.id).toBe(rule.other?.relation === "disagrees");
    }
  });

  it("makes a rule of another policy that disagrees something the policy relates to", async () => {
    // As it was before a person settled it: two documents, and nothing else that disagrees.
    const rules = (await rulesOf("halden-goods")).filter((rule) => rule.id !== "halden-goods/clauses/refund-timing-answer@v1");
    const away = rules.find((rule) => rule.policy === "Refunds")!.id;
    const moved = rules.map((rule) => (rule.id === away ? { ...rule, policy: "Shipping" } : rule));
    const graph = graphOf(moved, "Refunds");
    expect(graph.links.filter(({ kind }) => kind === "Sources disagree")).toHaveLength(1);
    expect(graph.related.map((page) => page.id)).toEqual([away]);
    // With no plain words naming it, the disagreement alone brings it in.
    expect(graphOf(moved.map((rule) => ({ ...rule, summary: "" })), "Refunds").related.map((page) => page.id)).toEqual([away]);
  });

  it("calls every link Canon's but the one a quote backs", () => {
    expect((["Quoted from", "Part of", "Replaces", "Sources disagree", "Tied together by Canon", "Named in the plain words"] as const).filter((kind) => !byCanon(kind)))
      .toEqual(["Quoted from"]);
    expect([countOfLinks(1), countOfLinks(4)]).toEqual(["1 link", "4 links"]);
  });

  it("puts the policy in the address, both ways", () => {
    expect(graphHref("halden-goods", "Staff time off (internal)")).toBe("/halden-goods/wiki/graph?policy=Staff%20time%20off%20(internal)");
    expect(wikiPolicyHref("halden-goods", "Returns")).toBe("/halden-goods/wiki?policy=Returns");
  });
});
