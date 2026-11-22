import { fileURLToPath } from "node:url";
import path from "node:path";

/** Repo root, resolved from this file so commands work from any folder. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const RAW_DIR = path.join(ROOT, "raw");
export const WIKI_DIR = path.join(ROOT, "wiki");
export const REVIEW_DIR = path.join(ROOT, "review");
export const EVALS_DIR = path.join(ROOT, "evals");
export const CACHE_DIR = path.join(ROOT, ".canon-cache");

/** Repo-relative POSIX path, the form stored in frontmatter and eval files. */
export function rel(abs: string, root = ROOT): string {
  return path.relative(root, abs).split(path.sep).join("/");
}
