import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { ROOT, rel } from "./paths.ts";

export const PAGE_TYPES = ["source", "policy", "clause", "topic", "conflict"] as const;
export type PageType = (typeof PAGE_TYPES)[number];
export const STATUSES = ["active", "superseded", "draft", "needs-review"] as const;

/** Folder each page type lives in. */
export const TYPE_DIR: Record<PageType, string> = {
  source: "sources",
  policy: "policies",
  clause: "clauses",
  topic: "topics",
  conflict: "conflicts",
};

export interface Page {
  id: string;
  file: string; // repo-relative
  data: Record<string, unknown>;
  body: string;
  links: string[]; // [[ids]] found in the body, outside a clause's quote, and in id-list fields
  quote: string | null; // clause quote block, lines joined with spaces
  summary: string; // clause body after the quote block
}

const LINK = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;

export function linksIn(text: string): string[] {
  return [...text.matchAll(LINK)].map((m) => m[1]!.trim());
}

/** Splits a clause body into its leading `>` quote block and the rest. */
export function splitClause(body: string): { quote: string | null; summary: string } {
  const lines = body.replace(/^\s*\n/, "").split("\n");
  const quoteLines: string[] = [];
  let i = 0;
  while (i < lines.length && /^\s*>/.test(lines[i]!)) {
    quoteLines.push(lines[i]!.replace(/^\s*>\s?/, ""));
    i++;
  }
  const quote = quoteLines.length ? quoteLines.join(" ").replace(/\s+/g, " ").trim() : null;
  return { quote, summary: lines.slice(i).join("\n").trim() };
}

/** Frontmatter fields that hold page ids, so the link graph includes them. */
const ID_FIELDS = ["clauses", "related", "between", "policy", "supersedes", "settled_by"];

function dateString(v: unknown): unknown {
  return v instanceof Date ? v.toISOString().slice(0, 10) : v;
}

async function walk(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(abs)));
    else if (entry.name.endsWith(".md")) out.push(abs);
  }
  return out.sort();
}

/** The three root files every tenant wiki has; they are not typed pages. */
export const ROOT_FILES = ["index.md", "log.md", "open-questions.md"];

export async function loadWiki(tenant: string, root = ROOT): Promise<{ pages: Page[]; rootFiles: Record<string, string> }> {
  const base = path.join(root, "wiki", tenant);
  const pages: Page[] = [];
  const rootFiles: Record<string, string> = {};
  for (const abs of await walk(base)) {
    const relToTenant = path.relative(base, abs).split(path.sep).join("/");
    const raw = await readFile(abs, "utf8");
    if (ROOT_FILES.includes(relToTenant)) {
      rootFiles[relToTenant] = raw;
      continue;
    }
    const parsed = matter(raw);
    const data = Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k, dateString(v)]));
    const fieldLinks = ID_FIELDS.flatMap((f) => {
      const v = data[f];
      return Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : [];
    });
    const { quote, summary } = data.type === "clause" ? splitClause(parsed.content) : { quote: null, summary: "" };
    pages.push({
      id: `${tenant}/${relToTenant.replace(/\.md$/, "")}`,
      file: rel(abs, root),
      data,
      body: parsed.content,
      // A document's own words can hold [[brackets]], and those never lead to a page.
      links: [...new Set([...linksIn(data.type === "clause" ? summary : parsed.content), ...fieldLinks])],
      quote,
      summary,
    });
  }
  return { pages, rootFiles };
}

/** In force on a date: inside its effective range and not a draft. A superseded clause is in force for dates before its replacement. */
export function inForce(clause: Page, asOf: string): boolean {
  const from = String(clause.data.effective_from);
  const to = clause.data.effective_to == null ? null : String(clause.data.effective_to);
  return clause.data.status !== "draft" && from <= asOf && (to === null || to >= asOf);
}

/** `halden-goods/clauses/returns-window@v2` -> `halden-goods/clauses/returns-window`. */
export function baseId(id: string): string {
  return id.replace(/@v\d+$/, "");
}
