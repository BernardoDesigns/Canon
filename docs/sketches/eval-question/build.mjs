// Fills template.html with three saved live eval runs. Free: it only reads evals/ and wiki/.
// Run from the repo root: node docs/sketches/eval-question/build.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadQuestionSet } from "../../../engine/evals.ts";
import { normalize } from "../../../engine/text.ts";
import { loadWiki, splitClause } from "../../../engine/wiki.ts";

const dir = "docs/sketches/eval-question";
// The runs the sketch was picked on. Named, so a newer run doesn't change what the owner saw.
const RUNS = {
  hal: ["halden-goods", "Halden Goods", "2026-12-23T17-28-52-598Z-anthropic.json"],
  old: ["halden-goods", "Halden Goods", "2026-12-23T16-25-43-597Z-anthropic.json"],
  bri: ["brightwater-labs", "Brightwater Labs", "2026-12-23T16-48-33-705Z-anthropic.json"],
};
const date = (at, o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(at)).replace(/\s/g, " ");
const plain = (text) => normalize(text).toLowerCase();

async function load([tenant, co, file]) {
  const set = Object.fromEntries((await loadQuestionSet(tenant)).questions.map((q) => [q.id, q]));
  const clauses = (await loadWiki(tenant)).pages.filter((p) => p.data.type === "clause").map((p) => ({
    id: p.id, title: String(p.data.title), quote: splitClause(p.body).quote ?? "", files: p.data.sources.map((s) => s.split("#")[0]),
  }));
  const title = (id) => clauses.find((c) => c.id === id)?.title ?? id;
  // The question set names a rule by its document and words, a run by its clause id.
  const holding = (cite) => clauses.filter((c) => c.files.includes(cite.source) && plain(c.quote).includes(plain(cite.quote)));
  const files = readdirSync(`evals/${tenant}/runs`).filter((f) => f.includes("-anthropic") && f <= file).sort();
  const runs = files.map((f) => JSON.parse(readFileSync(`evals/${tenant}/runs/${f}`, "utf8")));
  const run = runs.at(-1);
  const days = run.results.map((r) => r.as_of);
  const usual = days.toSorted((a, b) => days.filter((d) => d === b).length - days.filter((d) => d === a).length)[0];
  return {
    co, when: `${date(run.started, { dateStyle: "long" })}, ${date(run.started, { timeStyle: "short" })} UTC`,
    qs: run.results.map((r) => {
      const { expect } = set[r.id];
      const a = r.answer;
      const need = (expect.cites ?? []).map(holding);
      const had = need.filter((rules) => rules.some((c) => a.context_ids.includes(c.id))).length;
      return {
        id: r.id, q: r.question, asOf: r.as_of === usual ? null : date(r.as_of, { dateStyle: "long" }),
        want: { answer: "a", escalate: "h", answer_or_escalate: "e" }[r.expected ?? expect.outcome], ok: r.pass, out: a.escalate ? "h" : "a",
        say: a.escalate ? a.escalate_reason : a.answer,
        need: need.flat().map((c) => ({ t: c.title, q: c.quote })),
        found: need.length ? had >= (expect.cites_all_if_answered ? need.length : 1) : null,
        cites: a.citations.map((c) => ({ t: title(c.clause_id), q: c.quote })),
        read: a.context_ids.map(title),
        hist: runs.flatMap((past) => past.results.filter((p) => p.id === r.id).map((p) => p.pass)),
      };
    }),
  };
}

const D = {};
for (const [key, run] of Object.entries(RUNS)) D[key] = await load(run);
// The one made-up result: a Halden answer that quotes Brightwater. It has never happened.
const theirs = D.bri.qs.find((q) => q.id === "bw-01");
D.leak = {
  ...D.hal, fake: true,
  qs: D.hal.qs.map((q) => (q.id === "hg-23" ? { ...q, ok: false, leak: "Brightwater Labs", say: "Full-time employees receive 20 days of paid time off per calendar year.", cites: [theirs.need[0]], hist: [...q.hist.slice(0, -1), false] } : q)),
};
for (const [key, d] of Object.entries(D)) console.log(key, d.when, "| wrong:", d.qs.filter((q) => !q.ok).map((q) => q.id).join(" "));
const json = JSON.stringify(D).replace(/</g, "\\u003c");
writeFileSync(`${dir}/sketch.html`, readFileSync(`${dir}/template.html`, "utf8").replace("__DATA__", () => json));
