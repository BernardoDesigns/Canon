/**
 * Mobile rule 1 (docs/plans/phase-2.md, section 8): the engine, the API routes
 * and the lib/kb client stay independent of the web app, with nothing that
 * assumes a browser, so a native app could reuse them later.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DIRS = ["engine", "app/api", "lib/kb"];

const sources = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = path.join(dir, d.name);
    if (d.isDirectory()) return sources(rel);
    return /\.(ts|tsx|js|mjs)$/.test(d.name) ? [rel] : [];
  });

// Blank out comments and string contents in one left-to-right pass, so prose like
// "source document." in a prompt or "within this window" in a comment doesn't count.
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');

describe("mobile rule 1: no browser or web-app code in engine/, app/api/ or lib/kb/", () => {
  const files = DIRS.flatMap(sources);

  it("finds the files it checks", () => {
    expect(files.length).toBeGreaterThan(10);
    expect(files.some((f) => f.endsWith("lib/kb/client.ts"))).toBe(true);
  });

  it("imports no React, Carbon, Next UI modules, components or app pages", () => {
    const bad = /^(react|react-dom)(\/|$)|^@carbon\/|^@ibm\/|^next\/(link|navigation|image|font|head|script|dynamic)|(^|\/)components\/|(^|\/)app\/(?!api\/)|(^|\/)stories\//;
    const hits: string[] = [];
    for (const f of files) {
      const src = readFileSync(path.join(ROOT, f), "utf8");
      for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
        const spec = m[1]!;
        const resolved = spec.startsWith(".") ? path.relative(ROOT, path.resolve(ROOT, path.dirname(f), spec)) : spec;
        if (bad.test(spec) || (spec.startsWith(".") && bad.test(resolved))) hits.push(`${f}: ${spec}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("uses no window, document, browser storage or navigator", () => {
    const hits = files.filter((f) =>
      /(?<![.\w$])(window|document|navigator|localStorage|sessionStorage|indexedDB)\b/.test(code(readFileSync(path.join(ROOT, f), "utf8"))),
    );
    expect(hits).toEqual([]);
  });
});
