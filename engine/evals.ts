import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import { CONFLICT_KINDS, isConflictKind, type ConflictKind } from "./conflicts.ts";
import { ROOT } from "./paths.ts";
import { sourceText } from "./raw.ts";
import { loadTenants } from "./tenants.ts";
import { normalize } from "./text.ts";

export const OUTCOMES = ["answer", "escalate", "answer_or_escalate"] as const;

export interface ExpectedCite {
  source: string;
  quote: string;
}
export interface Question {
  id: string;
  question: string;
  as_of?: string;
  tags?: string[];
  note?: string;
  expect: {
    outcome: (typeof OUTCOMES)[number];
    answer_includes?: string[];
    /** At least one of these must appear (case-insensitive), for facts that can be worded several ways. */
    answer_includes_any?: string[];
    must_not_include?: string[];
    must_not_cite?: string[];
    cites?: ExpectedCite[];
    cites_all_if_answered?: boolean;
    /** The label on every conflict an answer lists. An answer that lists none fails. */
    conflict_kind?: ConflictKind;
  };
}
export interface QuestionSet {
  tenant: string;
  default_as_of: string;
  questions: Question[];
}

export async function loadQuestionSet(tenant: string, root = ROOT): Promise<QuestionSet> {
  const data = parse(await readFile(path.join(root, "evals", tenant, "questions.yaml"), "utf8")) as QuestionSet;
  data.default_as_of = String(data.default_as_of);
  for (const q of data.questions) if (q.as_of) q.as_of = String(q.as_of);
  return data;
}

/** Validates every question set against raw/. Returns problems as strings; empty means valid. */
export async function checkEvals(root = ROOT): Promise<{ verified: number; problems: string[] }> {
  const tenants = new Set(loadTenants(root).map((t) => t.id));
  const problems: string[] = [];
  let verified = 0;
  for (const dir of (await readdir(path.join(root, "evals"), { withFileTypes: true })).filter((d) => d.isDirectory())) {
    if (!existsSync(path.join(root, "evals", dir.name, "questions.yaml"))) continue;
    const set = await loadQuestionSet(dir.name, root);
    if (set.tenant !== dir.name || !tenants.has(set.tenant)) {
      problems.push(`evals/${dir.name}: tenant "${set.tenant}" doesn't match config/tenants.yaml or its folder`);
      continue;
    }
    const seen = new Set<string>();
    for (const q of set.questions) {
      if (seen.has(q.id)) problems.push(`${q.id}: duplicate id`);
      seen.add(q.id);
      if (!OUTCOMES.includes(q.expect?.outcome)) problems.push(`${q.id}: outcome must be one of ${OUTCOMES.join(", ")}`);
      if (q.expect?.answer_includes_any && !q.expect.answer_includes_any.length) problems.push(`${q.id}: answer_includes_any is empty`);
      const kind = q.expect?.conflict_kind;
      if (kind !== undefined && !isConflictKind(kind)) problems.push(`${q.id}: conflict_kind must be one of ${CONFLICT_KINDS.join(", ")}`);
      for (const c of q.expect?.cites ?? []) {
        if (!c.source.startsWith(`raw/${set.tenant}/`)) {
          problems.push(`${q.id}: source ${c.source} is outside raw/${set.tenant}/`);
          continue;
        }
        if (!existsSync(path.join(root, c.source))) {
          problems.push(`${q.id}: source ${c.source} does not exist`);
          continue;
        }
        if ((await sourceText(c.source, root)).includes(normalize(c.quote))) verified++;
        else problems.push(`${q.id}: quote not found verbatim in ${c.source}: "${c.quote}"`);
      }
    }
  }
  return { verified, problems };
}
