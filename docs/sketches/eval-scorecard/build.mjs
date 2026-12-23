// Fills template.html with the saved live eval runs. Free: it only reads evals/.
// Run from the repo root: node docs/sketches/eval-scorecard/build.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "yaml";

const dir = "docs/sketches/eval-scorecard";
const day = (iso, o) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
const long = (iso) => day(iso, { day: "numeric", month: "long", year: "numeric" });
const time = (iso) => iso.slice(11, 16);

function load(tenant) {
  const set = Object.fromEntries(parse(readFileSync(`evals/${tenant}/questions.yaml`, "utf8")).questions.map((q) => [q.id, q]));
  const runs = readdirSync(`evals/${tenant}/runs`).filter((f) => f.includes("anthropic")).sort()
    .map((f) => JSON.parse(readFileSync(`evals/${tenant}/runs/${f}`, "utf8")));
  return runs.map((run) => ({
    started: run.started,
    qs: run.results.map((r) => ({
      id: r.id, q: r.question, asOf: set[r.id].as_of ? long(set[r.id].as_of) : undefined,
      kind: { answer: "a", escalate: "h", answer_or_escalate: "e" }[set[r.id].expect.outcome],
      out: r.answer.escalate ? "h" : "a", ok: r.pass,
    })),
  }));
}
const score = (qs) => {
  const pct = (kind, hit) => { const g = qs.filter((q) => q.kind === kind); return Math.round((g.filter(hit).length / g.length) * 100); };
  return pct("a", (q) => q.ok) - pct("h", (q) => q.out === "a");
};
const withWas = (qs, prev) => qs.map((q) => { const w = prev?.find((p) => p.id === q.id); return w ? { ...q, was: { ok: w.ok, out: w.out } } : q; });
// Every run with its own questions. `move` compares only the questions both runs asked, so new questions can't move it.
const every = (runs) => runs.map((r, i) => {
  const prev = runs[i - 1], both = prev && r.qs.filter((q) => prev.qs.some((p) => p.id === q.id));
  return {
    label: `${day(r.started, { day: "numeric", month: "short" })} ${time(r.started)}`, when: at(r), prev: prev ? at(prev) : null, score: score(r.qs),
    move: prev ? score(both) - score(prev.qs.filter((p) => both.some((q) => q.id === p.id))) : null,
    added: prev ? r.qs.length - both.length : 0, qs: withWas(r.qs, prev?.qs),
  };
});

const h = load("halden-goods"), b = load("brightwater-labs");
const last = h.at(-1);
// The one made-up run: the latest Halden run with two results flipped.
const bad = last.qs.map((q) => (q.id === "hg-03" ? { ...q, out: "h", ok: false } : q.id === "hg-10" ? { ...q, out: "a", ok: false } : q));
const badRun = { started: "2026-12-24T09:00:00.000Z", qs: bad };
const at = (r) => `${long(r.started)}, ${time(r.started)} UTC`;
const D = {
  halden: { label: "Halden Goods, latest run", co: "Halden Goods", when: at(last), prev: at(h.at(-2)), runs: every(h), qs: withWas(last.qs, h.at(-2).qs) },
  bright: { label: "Brightwater Labs, latest run", co: "Brightwater Labs", when: at(b.at(-1)), prev: at(b.at(-2)), runs: every(b), qs: withWas(b.at(-1).qs, b.at(-2).qs) },
  bad: { label: "A bad day (made up)", co: "Halden Goods", when: "24 December 2026, 09:00 UTC", prev: at(last), fake: true, runs: every([...h, badRun]), qs: withWas(bad, last.qs) },
  first: { label: "Halden Goods, first run ever", co: "Halden Goods", when: at(h[0]), prev: null, runs: every(h.slice(0, 1)), qs: h[0].qs },
};
for (const [k, d] of Object.entries(D)) console.log(k, d.when, "| prev", d.prev, "| scores", d.runs.map((x) => `${x.score}(${x.move})`).join(" "));
const json = JSON.stringify(D).replace(/</g, "\\u003c");
writeFileSync(`${dir}/sketch.html`, readFileSync(`${dir}/template.html`, "utf8").replace("__DATA__", () => json));
