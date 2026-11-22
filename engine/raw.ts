import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { CACHE_DIR, RAW_DIR, ROOT, rel } from "./paths.ts";
import { extractText, formatOf, normalize, type Format } from "./text.ts";

export interface RawFile {
  tenant: string;
  drop: string; // YYYY-MM-DD folder name
  path: string; // repo-relative, e.g. raw/halden-goods/2026-11-20/terms-of-service.md
  format: Format;
}

const DROP = /^\d{4}-\d{2}-\d{2}$/;

/** Every source file for a tenant, oldest drop first, then by name. */
export async function listRaw(tenant: string, root = ROOT): Promise<RawFile[]> {
  const base = path.join(root, "raw", tenant);
  if (!existsSync(base)) return [];
  const files: RawFile[] = [];
  for (const drop of (await readdir(base)).filter((d) => DROP.test(d)).sort()) {
    for (const name of (await readdir(path.join(base, drop))).sort()) {
      const format = formatOf(name);
      if (!format) continue;
      files.push({ tenant, drop, path: rel(path.join(base, drop, name), root), format });
    }
  }
  return files;
}

function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

/**
 * Normalized text of a raw file, from the extract cache when its hash still
 * matches, otherwise extracted fresh and cached. Paths outside raw/ are refused.
 */
export async function sourceText(relPath: string, root = ROOT): Promise<string> {
  const clean = relPath.split("#")[0]!;
  const abs = path.resolve(root, clean);
  if (!abs.startsWith(path.join(root, "raw") + path.sep)) throw new Error(`Not a raw source: ${relPath}`);
  const bytes = await readFile(abs);
  const hash = sha256(bytes);
  const cacheFile = path.join(root, ".canon-cache", "extracts", `${clean.slice("raw/".length)}.json`);
  if (existsSync(cacheFile)) {
    const cached = JSON.parse(await readFile(cacheFile, "utf8")) as { sha256: string; text: string };
    if (cached.sha256 === hash) return cached.text;
  }
  const text = normalize(await extractText(abs));
  await mkdir(path.dirname(cacheFile), { recursive: true });
  await writeFile(cacheFile, JSON.stringify({ source: clean, sha256: hash, text }, null, 2));
  return text;
}

export interface IngestResult {
  file: RawFile;
  chars: number;
}

/** Extracts every raw file for a tenant into the cache. Never writes inside raw/. */
export async function ingest(tenant: string, root = ROOT): Promise<IngestResult[]> {
  const results: IngestResult[] = [];
  for (const file of await listRaw(tenant, root)) {
    const text = await sourceText(file.path, root);
    results.push({ file, chars: text.length });
  }
  return results;
}

export { CACHE_DIR, RAW_DIR };
