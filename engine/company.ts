import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Comparison, RuleAt } from "./compare.ts";
import type { ConflictKind } from "./conflicts.ts";
import { buildIndex } from "./indexer.ts";
import { FLAG_KIND } from "./questions.ts";
import { documentText, topicKey, type Reading } from "./read.ts";
import { formatOf, normalize } from "./text.ts";

/**
 * Writes a company's wiki pages from the documents Canon read and compared (Phase 3b), in the layout the demo companies
 * have, so asking, the Wiki, Review and lint work on them unchanged. Code only: no model is called here.
 */

export interface CompanyDocument {
  /** Under the company's root: raw/<company>/<day>/<file>. The file's name is Canon's own, with no comma or #. */
  path: string;
  /** The name the person gave it. Only ever shown. */
  name: string;
  /** YYYY-MM-DD */
  added: string;
  /** Its text, when Canon has it already. The file is only opened without it. */
  text?: string | null;
  reading: Pick<Reading, "rules" | "instructions" | "date">;
}

/** One wording, and every document that states it. */
interface Wording {
  title: string;
  quote: string;
  summary: string;
  policy: string;
  sources: string[];
  from: string;
  to: string | null;
  /** Every document that states it gives it a start Canon can't tell, so it may not hold yet and is never answered from. */
  unsure: boolean;
  /** The wording this one replaced, and the one that replaced it. */
  before?: Wording;
  after?: Wording;
  id: string;
}

const dayBefore = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** Words from a document or the model, as one line that can't hold a link or break the file. */
const line = (s: string) => s.replace(/\[{2,}|\]{2,}|[\p{Cc}\p{Cf}\p{Cs}\s]+/gu, " ").replace(/ +/g, " ").replaceAll('"', "'").trim();

/** Gives each name its own id: "Refund timing" is `refund-timing`, and the next one `refund-timing-2`. */
function namer(folder: string) {
  const used = new Set<string>();
  return (name: string) => {
    const base = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "") || "page";
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return `${folder}/${id}`;
  };
}

/** Saves the text Canon read as the file's extract, so lint checks each quote against the very same words. */
async function saveText({ path: file, text: known }: CompanyDocument, root: string): Promise<string> {
  const abs = path.join(root, file);
  const doc = known ? { text: known } : await documentText(abs);
  if ("reason" in doc) return "";
  const text = normalize(doc.text);
  const out = path.join(root, ".canon-cache", "extracts", `${file.slice("raw/".length)}.json`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify({ source: file, sha256: createHash("sha256").update(await readFile(abs)).digest("hex"), text }));
  return text;
}

/**
 * Writes wiki/<company>/ under `root`, which already holds the documents and has no pages yet. Returns how many rules were
 * left out because their quote isn't in the file any more. The comparison's places are the documents' own, so one made before newer documents
 * were added to the end still fits.
 */
export async function writeCompany(company: string, documents: CompanyDocument[], comparison: Comparison | null, opts: { root: string; today: string }): Promise<number> {
  const { root, today } = opts;
  const files = new Map<string, string>();
  const put = (id: string, type: string, title: string, sources: string[], more: Record<string, unknown>, body: string) => {
    const data = { id, type, tenant: company, title: line(title), sources, status: "active", updated: today, ...more };
    files.set(`${id.slice(company.length + 1)}.md`, `---\n${Object.entries(data).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n\n${body}\n`);
  };
  const clauseId = namer(`${company}/clauses`);
  const conflictId = namer(`${company}/conflicts`);
  const policyId = namer(`${company}/policies`);
  const sourceId = namer(`${company}/sources`);
  const questionId = namer("");

  const at = (r: RuleAt) => `${r.doc}.${r.rule}`;
  const changed = new Map((comparison?.changed ?? []).map((c) => [at(c.rule), c]));
  const gone = new Map((comparison?.gone ?? []).map((g) => [at(g.rule), g.effective_to]));
  const ruleOf = (r: RuleAt) => documents[r.doc]!.reading.rules[r.rule]!;
  const startOf = (r: RuleAt) => ruleOf(r).effective_from ?? documents[r.doc]!.reading.date ?? documents[r.doc]!.added;
  /** The first day any document clearly gives each wording. */
  const clear = new Map<string, string>();
  for (const [doc, d] of documents.entries()) {
    for (const [rule, { quote, unclear_start }] of d.reading.rules.entries()) {
      const [key, start] = [normalize(quote), startOf({ doc, rule })];
      if (!unclear_start && !(clear.get(key)! <= start)) clear.set(key, start);
    }
  }
  /**
   * The last day of a rule an older version of a document states. Only a clear start ends one, from that document or a later
   * one that repeats the new wording. Without any it holds on until the new wording is itself replaced.
   */
  const lastDay = (r: RuleAt): string | null => {
    const change = changed.get(at(r));
    if (!change) return gone.get(at(r)) ?? null;
    if (!change.by.some((b) => ruleOf(b).unclear_start)) return change.effective_to;
    const starts = change.by.flatMap((b) => (ruleOf(b).unclear_start ? (clear.get(normalize(ruleOf(b).quote)) ?? []) : startOf(b))).filter((start) => start > startOf(r));
    return starts.length ? dayBefore(starts.sort()[0]!) : lastDay(change.by[0]!);
  };

  const policies = new Map<string, { id: string; title: string }>();
  const wordings = new Map<string, Wording>();
  const wordingAt = new Map<string, Wording>();
  let left = 0;
  for (const [doc, d] of documents.entries()) {
    const text = d.reading.rules.length ? await saveText(d, root) : "";
    for (const [i, rule] of d.reading.rules.entries()) {
      const key = normalize(rule.quote);
      if (!key || !text.includes(key)) {
        left++;
        continue;
      }
      const from = startOf({ doc, rule: i });
      const to = lastDay({ doc, rule: i });
      if (to && to < from) continue; // Replaced before its first day, so it never held.
      const unsure = rule.unclear_start === true;
      const topic = topicKey(rule.topic);
      if (!policies.has(topic)) policies.set(topic, { id: policyId(topic), title: line(rule.topic) || "General" });
      const same = wordings.get(key);
      // Kept as the model copied them, not in the form they were compared in: "1½" must not become "11⁄2".
      const w: Wording = same ?? { title: line(rule.title) || "Rule", quote: rule.quote.replace(/\s+/g, " ").trim(), summary: line(rule.summary) || line(rule.title) || "Rule", policy: policies.get(topic)!.id, sources: [], from, to, unsure, id: "" };
      // A document that gives a clear start says when it holds. One that doesn't adds only itself.
      if (same?.unsure && !unsure) Object.assign(w, { from, to, unsure });
      else if (same && same.unsure === unsure) {
        if (from < w.from) w.from = from;
        w.to = w.to && to ? (w.to > to ? w.to : to) : null;
      }
      if (!w.sources.includes(d.path)) w.sources.push(d.path);
      wordings.set(key, w);
      wordingAt.set(at({ doc, rule: i }), w);
    }
  }

  // An older wording and the one that replaced it are versions of one page when one ends the day before the other starts.
  for (const { rule, by } of comparison?.changed ?? []) {
    const [older, newer] = [wordingAt.get(at(rule)), by.length === 1 ? wordingAt.get(at(by[0]!)) : undefined];
    if (!older || !newer || older === newer || older.after || newer.before || older.unsure || newer.unsure || older.to !== dayBefore(newer.from)) continue;
    older.after = newer;
    newer.before = older;
  }
  for (const last of [...wordings.values()].filter((w) => !w.after)) {
    const versions = [last];
    while (versions[0]!.before) versions.unshift(versions[0]!.before);
    const base = clauseId(last.title);
    versions.forEach((w, i) => (w.id = `${base}@v${i + 1}`));
  }
  for (const w of wordings.values()) {
    const version = Number(w.id.split("@v")[1]);
    const dates = { version, effective_from: w.from, effective_to: w.to, supersedes: w.before?.id ?? null };
    put(w.id, "clause", w.title, w.sources, { status: w.unsure ? "draft" : w.to || w.after ? "superseded" : "active", policy: w.policy, ...dates }, `> ${w.quote}\n\n${w.summary}`);
  }

  const sources = new Map(documents.map((d) => [d.path, sourceId(d.name)]));
  for (const { id, title } of policies.values()) {
    const rules = [...wordings.values()].filter((w) => w.policy === id);
    if (!rules.length) continue;
    const from = [...new Set(rules.flatMap((w) => w.sources))];
    put(id, "policy", title, from, { area: "general", clauses: rules.map((w) => w.id) }, `What the documents say about ${title}.\n\n## Sources\n\n${from.map((s) => `- [[${sources.get(s)}]]`).join("\n")}`);
  }

  const questions: string[] = [];
  const ask = (title: string, kind: string, from: string[], about: string, note: string) =>
    questions.push(`## ${line(title)}\n\n- id: ${questionId(title).slice(1)}\n- kind: ${kind}\n- owner: unassigned\n- status: open\n- opened: ${today}\n- source: ${from.join(", ")}\n- about: [[${about}]]\n\n${note}\n`);

  // Disagreements that share a wording are one conflict, so an answer that quotes it has to show every side.
  const conflicts: { sides: Set<Wording>; kind: ConflictKind; titles: string[]; reasons: string[] }[] = [];
  const disagree = (sides: Set<Wording>, kind: ConflictKind, title: string, reason: string) => {
    if (sides.size < 2) return;
    const joined = { sides, kind, titles: [line(title)], reasons: [line(reason)] };
    for (const c of conflicts.filter((c) => [...sides].some((w) => c.sides.has(w)))) {
      c.sides.forEach((w) => sides.add(w));
      if (c.kind !== joined.kind) joined.kind = "contradiction";
      joined.titles.unshift(...c.titles);
      joined.reasons.unshift(...c.reasons);
      conflicts.splice(conflicts.indexOf(c), 1);
    }
    conflicts.push(joined);
  };
  for (const d of comparison?.disagreements ?? []) disagree(new Set(d.rules.flatMap((r) => wordingAt.get(at(r)) ?? [])), d.kind, d.title, d.reason);
  // An older wording that another document still states holds beside whichever one took its place since, however many changes ago.
  const over = (w: Wording) => w.to !== null && w.to < today;
  const together = (a: Wording, b: Wording) => {
    const from = [a.from, b.from, today].sort().at(-1)!;
    return a !== b && !a.unsure && !b.unsure && [a, b].every((w) => !w.to || w.to >= from);
  };
  for (const { rule, by } of changed.values()) {
    const older = wordingAt.get(at(rule));
    const later = new Map(by.map((r) => [at(r), r]));
    for (const key of later.keys()) for (const r of changed.get(key)?.by ?? []) later.set(at(r), r);
    const beside = [...later.keys()].flatMap((key) => wordingAt.get(key) ?? []).filter((w) => older && together(older, w));
    if (older && beside.length) disagree(new Set([older, ...beside]), "superseded", older.title, "One document changed this rule, and another still says the older one.");
    // The new wording is never answered from, so an answer with the older one has to say that it may be out of date.
    const unclear = [...later.keys()].flatMap((key) => wordingAt.get(key) ?? []).filter((w) => w.unsure && !over(w));
    if (older && !older.unsure && !over(older)) disagree(new Set([older, ...unclear]), "superseded", older.title, "A newer document changes this rule, from a start that isn't one clear day.");
  }
  for (const c of conflicts) {
    const sides = [...c.sides];
    const from = [...new Set(sides.flatMap((w) => w.sources))];
    const title = [...new Set(c.titles)].join(", ").slice(0, 120);
    const id = conflictId(title);
    const reading = `Canon's reading: ${[...new Set(c.reasons)].filter(Boolean).join(" ") || "these rules don't say the same thing."}`;
    put(id, "conflict", title, from, { status: "needs-review", between: sides.map((w) => w.id), kind: c.kind, resolution: "open" }, `${reading}\n\n${sides.map((w) => `- [[${w.id}]]`).join("\n")}`);
    ask(`What is the rule on ${title}?`, "conflict", from, id, reading);
  }

  for (const w of wordings.values()) {
    if (!w.unsure || over(w) || conflicts.some((c) => c.sides.has(w))) continue;
    ask(`When does this start: ${w.title}?`, "gap", w.sources, w.id, "The document gives this rule a start that isn't one clear day, so Canon doesn't answer from it. A person should check when it starts.");
  }

  const flag = "prompt-injection";
  for (const d of documents) {
    const planted = d.reading.instructions.length > 0;
    if (!planted && ![...wordings.values()].some((w) => w.sources.includes(d.path))) continue;
    const id = sources.get(d.path)!;
    put(id, "source", d.name, [d.path], { raw_path: d.path, format: formatOf(d.path), drop_date: d.added, flags: planted ? [flag] : [] }, `Added on ${d.added}.`);
    if (planted) ask(`Can the line aimed at an AI in ${d.name} be removed?`, FLAG_KIND[flag]!, [d.path], id, "The document holds words aimed at an AI. Canon didn't follow them or make a rule of them. A person should check the document and take them out.");
  }

  files.set("log.md", `# Log\n\n- ${today}: ${documents.length} documents, ${wordings.size} rules.\n`);
  files.set("open-questions.md", `# Open questions\n\nWhat the documents don't settle.\n\n${questions.join("\n")}`);
  for (const [file, text] of files) {
    const abs = path.join(root, "wiki", company, file);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, text);
  }
  await buildIndex(company, root);
  return left;
}
