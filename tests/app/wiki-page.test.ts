import { describe, expect, it } from "vitest";
import { countOfRules, found, knownText, matchMessage, pieces, policiesOf } from "../../components/wiki/wiki.ts";
import { fixtureClient } from "../../lib/kb/fixtures/index.ts";

const reply = await fixtureClient("halden-goods").wiki();
const rules = reply.ok ? reply.data : [];

describe("the Wiki page's logic", () => {
  it("groups every rule under its policy, by name, and keeps a rule with no policy", () => {
    const policies = policiesOf(rules);
    expect(policies.map((p) => p.name)).toEqual([...policies.map((p) => p.name)].sort((a, b) => a.localeCompare(b)));
    expect(policies.reduce((n, p) => n + p.rules.length, 0)).toBe(rules.length);
    expect(policiesOf([{ ...rules[0]!, policy: null }])[0]!.name).toBe("Other rules");
  });

  it("finds a rule by its title, plain words or quote, and never by a label in the plain words", () => {
    const rule = { ...rules[0]!, title: "Cookies", summary: "[Unverified] Kept for a week.", quote: "We can't keep them." };
    for (const query of ["cook", "for a week", "keep them", "CAN’T"]) expect(found(rule, query), query).toBe(true);
    expect(found(rule, "unverified")).toBe(false);
  });

  it("cuts text at every mention, keeping the source's characters", () => {
    expect(pieces("Refund the refund.", "refund")).toEqual(["", "Refund", " the ", "refund", "."]);
    expect(pieces("Nothing here", "lamp")).toEqual(["Nothing here"]);
  });

  it("words one, many and none apart", () => {
    expect([0, 1, 2].map(countOfRules)).toEqual(["no rules", "1 rule", "2 rules"]);
    expect([0, 1, 2].map((n) => matchMessage(n, "x"))).toEqual(["No rule mentions “x”", "1 rule matches “x”", "2 rules match “x”"]);
    expect(knownText("Halden Goods", 1, 1)).toBe("What Canon knows about Halden Goods: 1 policy, 1 rule in force.");
  });
});
