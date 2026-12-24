/** The finished company the read-only demo shows (docs/specs/demo-samples.md), in demo/mine/. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { DemoResponses } from "../../engine/demo.ts";
import { type EvalRun, score } from "../../engine/eval-run.ts";
import { loadQuestionSet } from "../../engine/evals.ts";
import { documentText } from "../../engine/read.ts";
import { retrieve } from "../../engine/retrieve.ts";
import type { Setup } from "../../engine/setup-state.ts";
import { normalize } from "../../engine/text.ts";
import { inForce, loadWiki } from "../../engine/wiki.ts";
import { SAMPLE_DOCUMENTS } from "../../stories/documents/samples.ts";
import { DEMO_COMPANY, KEPT, makeCompany } from "../../tools/samples/demo.ts";

/** Every file under a folder, with what is in it. */
function filesIn(root: string, at = ""): Record<string, string> {
  const full = path.join(root, at);
  if (!statSync(full).isDirectory()) return { [at]: readFileSync(full, "utf8") };
  return Object.assign({}, ...readdirSync(full).map((name) => filesIn(root, path.join(at, name))));
}
const texts = new Map<string, string>();
let made: string;
beforeAll(async () => {
  made = mkdtempSync(path.join(tmpdir(), "canon-demo-company-"));
  await makeCompany(made); // It lints the pages too, with the documents there.
  for (const name of readdirSync(path.join(made, "raw/mine/2026-12-24"))) {
    const file = `raw/mine/2026-12-24/${name}`;
    const read = await documentText(path.join(made, file));
    texts.set(file, "text" in read ? normalize(read.text) : "");
  }
});

describe("demo/mine", () => {
  it("is what the saved results make, with nothing changed by hand", () => {
    for (const part of KEPT) expect(filesIn(DEMO_COMPANY, part)).toEqual(filesIn(made, part));
  });

  it("shows the six documents as the full app does", () => {
    const setup = JSON.parse(readFileSync(path.join(DEMO_COMPANY, "setup.json"), "utf8")) as Setup;
    expect(setup).toEqual({ state: "ready", answers: true, documents: SAMPLE_DOCUMENTS, not_compared: null, spent_usd: 0, samples: "2026-12-24" });
  });

  it("holds no copy of the documents", () => {
    expect(existsSync(path.join(DEMO_COMPANY, "raw"))).toBe(false);
  });
});

describe("its test questions", () => {
  it("expect quotes that are in the documents word for word, and that the search finds on that day", async () => {
    const set = await loadQuestionSet("mine", DEMO_COMPANY);
    expect(set.questions).toHaveLength(15);
    expect(new Set(set.questions.map((q) => q.id)).size).toBe(15);
    for (const q of set.questions) {
      const { context } = await retrieve("mine", q.question, q.as_of ?? set.default_as_of, DEMO_COMPANY);
      for (const c of q.expect.cites ?? []) {
        const quote = normalize(c.quote);
        expect(texts.get(c.source), `${q.id}: ${c.quote}`).toContain(quote);
        expect(context.some((x) => normalize(x.quote).includes(quote) || quote.includes(normalize(x.quote))), `${q.id} finds: ${c.quote}`).toBe(true);
      }
    }
  });
});

describe("its recorded answers", () => {
  const demo = JSON.parse(readFileSync(path.join(DEMO_COMPANY, "demo/responses.json"), "utf8")) as DemoResponses;
  const run = JSON.parse(readFileSync(path.join(DEMO_COMPANY, demo.from[0]!), "utf8")) as EvalRun;

  it("come from the one run by the real model, and each passed what was written down for it", async () => {
    const { questions, default_as_of } = await loadQuestionSet("mine", DEMO_COMPANY);
    expect(readdirSync(path.join(DEMO_COMPANY, "evals/mine/runs"))).toHaveLength(1);
    expect(demo.from).toHaveLength(1);
    expect(run.provider).toBe("anthropic");
    expect(demo.entries.map((e) => [e.question, e.as_of])).toEqual(questions.map((q) => [q.question, q.as_of ?? default_as_of]));
    for (const [i, q] of questions.entries()) expect(score(q, demo.entries[i]!.answer, "mine"), q.id).toEqual([]);
    // Nobody reworded one afterwards.
    expect(demo.entries.map((e) => e.answer)).toEqual(run.results.map((r) => r.answer));
  });

  it("quote their documents word for word, from the rule they name, which is in force that day", async () => {
    const clauses = new Map((await loadWiki("mine", DEMO_COMPANY)).pages.map((p) => [p.id, p]));
    let checked = 0;
    for (const { question, as_of, answer } of demo.entries) for (const c of answer.citations) {
      expect(texts.get(c.source), question).toContain(normalize(c.quote));
      const rule = clauses.get(c.clause_id)!;
      expect(inForce(rule, as_of), `${question}: ${c.clause_id}`).toBe(true);
      expect(normalize(rule.quote ?? ""), `${question}: ${c.clause_id}`).toContain(normalize(c.quote));
      expect(rule.data.sources, `${question}: ${c.clause_id}`).toContain(c.source);
      checked++;
    }
    expect(checked).toBe(33);
  });
});
