import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { ANSWER_PREFIX, answerFiles, type AnswerFile } from "./answers.ts";
import { CONFLICT_KINDS, isConflictKind } from "./conflicts.ts";
import { ROOT } from "./paths.ts";
import { FLAG_KIND, QUESTION_FIELDS, QUESTION_KINDS, isQuestionKind, parseQuestions } from "./questions.ts";
import { sourceText } from "./raw.ts";
import { markdownToText, normalize } from "./text.ts";
import { PAGE_TYPES, STATUSES, TYPE_DIR, baseId, linksIn, loadWiki, type Page, type PageType } from "./wiki.ts";

export type Level = "error" | "warning";
export interface Finding {
  level: Level;
  rule: string;
  page: string; // page id or root file
  message: string;
}

const COMMON = ["id", "type", "tenant", "title", "sources", "status", "updated"];
const REQUIRED: Record<PageType, string[]> = {
  source: ["raw_path", "format", "drop_date", "flags"],
  policy: ["area", "clauses"],
  clause: ["policy", "version", "effective_from", "effective_to", "supersedes"],
  topic: ["related"],
  conflict: ["between", "kind", "resolution"],
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date; // reported as a bad date
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Whether two clauses are in force on the same day. */
function overlap(a: Page, b: Page): boolean {
  const days = (p: Page) => [String(p.data.effective_from), p.data.effective_to === null ? "9999-12-31" : String(p.data.effective_to)] as const;
  const [[aFrom, aTo], [bFrom, bTo]] = [days(a), days(b)];
  return aFrom <= aTo && bFrom <= bTo && aFrom <= bTo && bFrom <= aTo;
}

/** Every file in a tenant's raw/, however deep, spelled the way the disk has it. Repo-relative. */
async function rawPaths(tenant: string, root: string): Promise<string[]> {
  const base = path.join(root, "raw", tenant);
  if (!existsSync(base)) return [];
  const entries = await readdir(base, { recursive: true, withFileTypes: true });
  return entries.filter((e) => !e.isDirectory()).map((e) => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join("/")).sort();
}

export async function lintTenant(tenant: string, root = ROOT): Promise<Finding[]> {
  const findings: Finding[] = [];
  const add = (level: Level, rule: string, page: string, message: string) => findings.push({ level, rule, page, message });
  const { pages, rootFiles } = await loadWiki(tenant, root);
  const byId = new Map(pages.map((p) => [p.id, p]));

  for (const f of ["index.md", "log.md", "open-questions.md"]) {
    if (!(f in rootFiles)) add("error", "missing-root-file", f, `wiki/${tenant}/${f} is missing`);
  }

  // Frontmatter shape
  for (const p of pages) {
    const type = p.data.type as PageType;
    if (!PAGE_TYPES.includes(type)) {
      add("error", "bad-type", p.id, `type "${String(p.data.type)}" is not one of ${PAGE_TYPES.join(", ")}`);
      continue;
    }
    for (const field of [...COMMON, ...REQUIRED[type]]) {
      if (!(field in p.data)) add("error", "missing-field", p.id, `missing required field "${field}"`);
    }
    if (p.data.id !== p.id) add("error", "id-mismatch", p.id, `frontmatter id "${String(p.data.id)}" doesn't match the file path`);
    if (p.data.tenant !== tenant) add("error", "tenant-mismatch", p.id, `tenant "${String(p.data.tenant)}" in a ${tenant} page`);
    if (!p.id.startsWith(`${tenant}/${TYPE_DIR[type]}/`)) add("error", "wrong-folder", p.id, `${type} pages live in ${TYPE_DIR[type]}/`);
    if (!STATUSES.includes(p.data.status as (typeof STATUSES)[number])) add("error", "bad-status", p.id, `status "${String(p.data.status)}" is not valid`);
    if (type === "conflict" && "kind" in p.data && !isConflictKind(p.data.kind)) add("error", "bad-kind", p.id, `kind "${String(p.data.kind)}" is not one of ${CONFLICT_KINDS.join(", ")}`);
    if ("review" in p.data) add("error", "review-in-frontmatter", p.id, "review state lives in review/, never in frontmatter");
    if (!Array.isArray(p.data.sources)) add("error", "bad-sources", p.id, "sources must be a list");
  }

  // Sources exist and belong to this tenant. The list has the exact spelling, so no other way to write a path gets past a check.
  const inRaw = new Set(await rawPaths(tenant, root));
  for (const p of pages) {
    const sources = Array.isArray(p.data.sources) ? (p.data.sources as unknown[]).map(String) : [];
    if (p.data.type === "source" && p.data.raw_path && !sources.includes(String(p.data.raw_path))) {
      add("error", "bad-sources", p.id, "a source page must list its raw_path in sources");
    }
    for (const s of sources) {
      const file = s.split("#")[0]!;
      if (!file.startsWith(`raw/${tenant}/`)) add("error", "cross-tenant-source", p.id, `source ${s} is outside raw/${tenant}/`);
      else if (!inRaw.has(file)) add("error", "missing-source", p.id, `source ${file} does not exist`);
    }
  }

  // A person's answer in raw/ is one they saved, word for word
  const { all, current } = await answerFiles(tenant, root);
  const answers = new Map(all.map((f) => [f.path, f]));
  for (const file of inRaw) {
    if (!path.basename(file).toLowerCase().startsWith(ANSWER_PREFIX)) continue;
    if ((await readFile(path.join(root, file), "utf8")) !== answers.get(file)?.text) add("error", "answer-not-saved", file, `doesn't match an answer saved in review/${tenant}/decisions.jsonl`);
  }
  for (const f of current) if (!inRaw.has(f.path)) add("warning", "answer-not-written", f.path, `a saved answer isn't in raw/ yet: run npm run answers -- ${tenant}`);

  // Links: broken, cross-tenant, orphans
  const inbound = new Map<string, number>(pages.map((p) => [p.id, 0]));
  const rootLinks = (name: string) => linksIn(rootFiles[name] ?? "");
  for (const [name, links] of [["open-questions.md", rootLinks("open-questions.md")], ["log.md", rootLinks("log.md")]] as const) {
    for (const l of links) if (inbound.has(l)) inbound.set(l, inbound.get(l)! + 1);
    for (const l of links) if (!byId.has(l)) add("error", "broken-link", name, `[[${l}]] does not exist`);
  }
  for (const p of pages) {
    for (const l of p.links) {
      if (!l.startsWith(`${tenant}/`)) add("error", "cross-tenant-link", p.id, `[[${l}]] points outside ${tenant}`);
      else if (!byId.has(l)) add("error", "broken-link", p.id, `[[${l}]] does not exist`);
      else if (l !== p.id) inbound.set(l, inbound.get(l)! + 1);
    }
  }
  for (const [id, n] of inbound) if (n === 0) add("error", "orphan", id, "no page links here (index.md doesn't count)");
  for (const l of rootLinks("index.md")) if (!byId.has(l)) add("error", "broken-link", "index.md", `[[${l}]] does not exist`);
  const indexed = new Set(rootLinks("index.md"));
  for (const p of pages) if (!indexed.has(p.id)) add("error", "not-indexed", p.id, "missing from index.md (run npm run index)");

  // Clauses: quote present and verbatim, versions consistent
  const clauses = pages.filter((p) => p.data.type === "clause");
  /** The saved answer each clause quotes, for the ones whose words are a person's and in no document they cite. */
  const quotedAnswer = new Map<string, AnswerFile>();
  for (const c of clauses) {
    if (!c.quote) {
      add("error", "missing-quote", c.id, "clause body must start with a > quote block");
      continue;
    }
    if (!c.summary) add("error", "missing-summary", c.id, "clause needs a plain language summary after the quote");
    const sources = Array.isArray(c.data.sources) ? (c.data.sources as unknown[]).map(String) : [];
    const from: AnswerFile[] = [];
    let inDocument = false;
    for (const s of sources) {
      const file = s.split("#")[0]!;
      if (!file.startsWith(`raw/${tenant}/`) || !inRaw.has(file)) continue;
      // Of an answer file only the person's words count, never the question or Canon's own line above them.
      const answer = answers.get(file);
      const quote = c.quote;
      const texts = answer ? [normalize(answer.words), normalize(markdownToText(answer.words))] : [await sourceText(file, root)];
      if (!texts.some((text) => text.includes(normalize(quote)))) continue;
      if (answer) from.push(answer);
      else inDocument = true;
    }
    if (from.length > 1) add("error", "bad-sources", c.id, `quotes ${from.length} answers: each one needs its own version, because no answer held in between`);
    if (from.length && !inDocument) quotedAnswer.set(c.id, from[0]!);
    if (!from.length && !inDocument) add("error", "quote-not-verbatim", c.id, "quote not found verbatim in any of its sources");
    for (const field of ["effective_from"]) {
      if (!DATE.test(String(c.data[field]))) add("error", "bad-date", c.id, `${field} must be YYYY-MM-DD`);
    }
    if (c.data.effective_to !== null && !DATE.test(String(c.data.effective_to))) add("error", "bad-date", c.id, "effective_to must be YYYY-MM-DD or null");
    if (!/@v\d+$/.test(c.id)) add("error", "clause-version-id", c.id, "clause ids end in @v<version>");
    else if (Number(c.id.split("@v")[1]) !== Number(c.data.version)) add("error", "clause-version-id", c.id, "version field doesn't match the id suffix");
    if (c.data.policy && byId.get(String(c.data.policy))?.data.type !== "policy") add("error", "bad-policy", c.id, "policy must point at a policy page");
  }
  const families = new Map<string, Page[]>();
  for (const c of clauses) families.set(baseId(c.id), [...(families.get(baseId(c.id)) ?? []), c]);
  for (const [base, versions] of families) {
    const active = versions.filter((v) => v.data.status === "active");
    if (active.length > 1) add("error", "double-active", base, `${active.length} active versions: ${active.map((v) => v.id).join(", ")}`);
    const sorted = [...versions].sort((a, b) => Number(a.data.version) - Number(b.data.version));
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (cur.data.supersedes !== prev.id) add("error", "version-chain", cur.id, `supersedes should be ${prev.id}`);
      const latest = dayBefore(String(cur.data.effective_from));
      const to = prev.data.effective_to === null ? null : String(prev.data.effective_to);
      // After a person's answer there can be days when none holds. Two versions never hold at once.
      if (quotedAnswer.has(prev.id) ? to === null || to > latest : to !== latest) {
        add("error", "overlapping-dates", prev.id, `effective_to should be ${latest}, the day before ${cur.id} takes effect`);
      }
      if (prev.data.status !== "superseded") add("error", "version-chain", prev.id, "an older version must be superseded");
    }
    // An answer is quoted from the day it was saved until the day before the person decided something else. It may name other
    // days itself, which only a person can read, so what could be right for that reason is a warning.
    for (const [i, c] of sorted.entries()) {
      const answer = quotedAnswer.get(c.id);
      if (!answer) continue;
      const from = String(c.data.effective_from);
      const to = c.data.effective_to === null ? null : String(c.data.effective_to);
      if (from < answer.day) add("warning", "answer-starts-early", c.id, `starts on ${from}, and the person answered on ${answer.day}: right only if the answer names that start`);
      if (sorted.slice(i + 2).some((later) => overlap(c, later))) add("error", "overlapping-dates", c.id, "in force on the same day as a later version");
      const end = answer.replaced && dayBefore(answer.replaced);
      if (!end) {
        if (to !== null) add("warning", "answer-ends-early", c.id, `ends on ${to}, and the person's answer still holds: right only if it names that end`);
        continue;
      }
      const following = quotedAnswer.get(sorted[i + 1]?.id ?? "");
      const startsLater = following?.question === answer.question && following.run === answer.run && all.indexOf(following) > all.indexOf(answer);
      if (to === null || (to > end && !startsLater)) add("error", "answer-replaced", c.id, `the person decided something else on ${answer.replaced}, so effective_to should be ${end}`);
      else if (answer.withdrawn && to >= answer.withdrawn) add("error", "answer-replaced", c.id, `the person took the answer back on ${answer.withdrawn}, so effective_to can't be later than ${dayBefore(answer.withdrawn)}`);
      else if (to > end) add("warning", "answer-runs-on", c.id, `ends on ${to}, and the person gave another answer on ${answer.replaced}: right only if that one names a later start`);
      else if (to < end) add("warning", "answer-ends-early", c.id, `ends on ${to}, and the person's answer held until ${end}: right only if it names that end`);
    }
  }

  // Open questions: every item complete and open, and nothing that needs a person left unfiled
  const file = "open-questions.md";
  const questions = parseQuestions(rootFiles[file] ?? "");
  const seen = new Set<string>();
  for (const q of questions) {
    const { id, kind, status, opened, source } = q.fields;
    const name = `"${id || q.title}"`;
    for (const f of QUESTION_FIELDS) if (!q.fields[f]) add("error", "question-field", file, `${name} is missing "${f}"`);
    if (id && seen.has(id)) add("error", "question-id", file, `${name} is used by more than one question`);
    seen.add(id);
    if (kind && !isQuestionKind(kind)) add("error", "question-kind", file, `${name}: kind "${kind}" is not one of ${QUESTION_KINDS.join(", ")}`);
    if (status && status !== "open") add("error", "question-status", file, `${name}: status "${status}" is not "open". A person closes a question in review/, never here`);
    if (opened && !DATE.test(opened)) add("error", "bad-date", file, `${name}: opened must be YYYY-MM-DD`);
    if (source && !q.sources.length && kind !== "gap") add("error", "question-source", file, `${name}: only a gap has no source`);
    for (const s of q.sources) {
      const raw = s.split("#")[0]!;
      if (!raw.startsWith(`raw/${tenant}/`)) add("error", "cross-tenant-source", file, `${name}: source ${s} is outside raw/${tenant}/`);
      else if (!inRaw.has(raw)) add("error", "missing-source", file, `${name}: source ${raw} does not exist`);
    }
  }
  const filed = (page: string, kind?: string) => questions.some((q) => q.about.includes(page) && (!kind || q.fields.kind === kind));
  for (const p of pages) {
    if (p.data.type === "conflict" && p.data.resolution === "open" && !filed(p.id, "conflict")) add("error", "unfiled", p.id, `open conflict with no conflict question about it in ${file}`);
    if (p.data.type === "source") {
      for (const flag of (Array.isArray(p.data.flags) ? p.data.flags : []) as string[]) {
        if (!filed(p.id, FLAG_KIND[flag])) add("error", "unfiled", p.id, `flagged ${flag}, with no ${FLAG_KIND[flag] ?? "question"} item about it in ${file}`);
      }
    }
  }

  // A conflict is settled only by a clause that quotes a person's saved answer to it, for as long as the answer holds
  const settles = new Set<string>();
  const answersOf = (c: Page) => (Array.isArray(c.data.sources) ? c.data.sources : []).map((s) => answers.get(String(s).split("#")[0]!));
  for (const p of pages.filter((p) => p.data.type === "conflict" && "settled_by" in p.data)) {
    if (!Array.isArray(p.data.settled_by)) add("error", "settled-by", p.id, "settled_by must be a list of clause ids");
    if (p.data.kind === "two-views" && [p.data.settled_by].flat().some((id) => byId.get(String(id))?.data.effective_to === null)) add("error", "settled-by", p.id, "both sides can be right, so one answer never settles it");
    const asked = questions.filter((q) => q.fields.kind === "conflict" && q.about.includes(p.id)).map((q) => q.fields.id);
    for (const c of [p.data.settled_by].flat().map((id) => byId.get(String(id)))) {
      if (!c) continue; // reported as a broken link
      settles.add(c.id);
      const from = answersOf(c);
      if (c.data.type !== "clause" || !from.length || !from.every((f) => f && asked.includes(f.question))) add("error", "settled-by", p.id, `${c.id} doesn't quote an answer a person saved to this question`);
    }
  }
  for (const c of clauses) {
    const asked = answersOf(c).find((f) => questions.some((q) => q.fields.id === f?.question && q.fields.kind === "conflict"));
    if (asked && !settles.has(c.id)) add("error", "settled-by", c.id, `answers "${asked.question}", but no conflict page lists it in settled_by`);
  }

  // Warnings a human should see
  for (const p of pages) {
    if (p.data.type === "conflict" && p.data.resolution === "open") add("warning", "open-conflict", p.id, p.data.settled_by ? "settled by a person's answer, and the documents still disagree" : "unresolved: review needed");
    if (p.data.type === "source") {
      for (const flag of (Array.isArray(p.data.flags) ? p.data.flags : []) as string[]) {
        add("warning", `flag:${flag}`, p.id, `source flagged ${flag}`);
      }
    }
  }
  return findings;
}
