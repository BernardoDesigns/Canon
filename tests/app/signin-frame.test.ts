import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ANSWER, DOCUMENT, SHELF } from "../../components/signin/example.ts";
import { returnPath, signInHref } from "../../components/signin/returnPath.ts";
import { policiesOf } from "../../components/wiki/wiki.ts";
import { fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, WikiRule } from "../../lib/kb/types.ts";

describe("the answer beside the sign-in form", () => {
  it("is a recorded one, word for word, with every fact behind it", () => {
    const { entries } = JSON.parse(readFileSync("demo/responses.json", "utf8")) as { entries: { tenant: string; question: string; answer: Answer }[] };
    const recorded = entries.find((e) => e.tenant === "halden-goods" && e.question === ANSWER.question);
    const { clause_titles, ...answer } = ANSWER;
    expect(answer).toEqual(recorded?.answer);
    expect(Object.keys(clause_titles!)).toEqual(answer.citations.map((c) => c.clause_id));
  });

  it("names the clause and the document as the wiki does", () => {
    const page = (id: string) => readFileSync(`wiki/${id}.md`, "utf8");
    const [[id, title]] = Object.entries(ANSWER.clause_titles!) as [[string, string]];
    expect(page(id)).toContain(`title: "${title}"`);
    const source = page("halden-goods/sources/2026-11-20-shipping");
    expect(source).toContain(`title: "${DOCUMENT}"`);
    expect(source).toContain(`raw_path: "${ANSWER.citations[0]!.source}"`);
  });

  it("stands before one book for each Halden policy, with a line for each rule", async () => {
    expect(fixtures("halden-goods").tenant.name).toBe("Halden Goods");
    const reply = await fixtureClient("halden-goods").wiki();
    if (!reply.ok) throw new Error("no wiki");
    expect(SHELF).toEqual(policiesOf(reply.data as WikiRule[]).map((policy) => policy.rules.length));
  });
});

describe("the page to go back to", () => {
  it.each([
    ["/halden-goods/ask", "/halden-goods/ask"],
    ["http://localhost:3000/halden-goods/wiki?q=refund#top", "/halden-goods/wiki?q=refund#top"],
  ])("keeps the path of %s", (asked, path) => expect(returnPath(asked)).toBe(path));

  it.each(["https://evil.example/", "//evil.example/", "/\\evil.example/", "https://evil.example//evil.example/", "javascript:alert(1)", "x:https://evil.example/", "x:/\\evil.example/", "x://evil.example", "http://["])("never leaves this site: %s", (asked) =>
    expect(new URL(returnPath(asked), "https://canon.example").origin).toBe("https://canon.example"),
  );

  it.each([undefined, "", "/sign-in?callbackUrl=%2Fsign-in", "/sign-out", "/api/auth/signin"])("is Canon's first page for %s", (asked) => expect(returnPath(asked)).toBe("/"));

  it("comes back whole from the sign-in page's own address", () => {
    const to = "/halden-goods/wiki?q=a&b=c#top";
    expect(returnPath(new URL(signInHref(to), "http://canon").searchParams.get("callbackUrl")!)).toBe(to);
  });
});
