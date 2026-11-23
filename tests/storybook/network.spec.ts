/**
 * The Storybook network-block test (docs/plans/phase-2.md, section 5; plan 7.1).
 * Run with `npm run test:storybook`, which builds storybook-static/ first.
 *
 * - Serves storybook-static/ from a throwaway static server on a random local
 *   port, started and stopped by this file.
 * - Opens every story in both themes in headless Chromium. Any request to a
 *   non-local host is blocked and recorded; the test fails on any of them,
 *   api.anthropic.com and font servers included.
 * - Checks each story's <html> carries the requested theme marks.
 * - Scans the built bundle for the Anthropic host, the key's name, and any
 *   module from engine/, lib/kb/server or the fixture builder.
 */
import { expect, test } from "@playwright/test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

const STATIC = path.resolve("storybook-static");
const THEMES = { light: "white", dark: "g100" } as const;
const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".ico": "image/x-icon",
};

let server: Server;
let origin = "";

test.beforeAll(async () => {
  if (!existsSync(path.join(STATIC, "index.json"))) throw new Error("storybook-static/ is missing. Run `npm run test:storybook`, which builds it first.");
  server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://local");
    const file = path.join(STATIC, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(STATIC) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
});

function storyIds(): string[] {
  const index = JSON.parse(readFileSync(path.join(STATIC, "index.json"), "utf8")) as { entries: Record<string, { type: string }> };
  return Object.entries(index.entries).filter(([, e]) => e.type === "story").map(([id]) => id);
}

test("every story, in both themes, makes no outside request and carries the requested theme marks", async ({ page }) => {
  const ids = storyIds();
  expect(ids.length).toBeGreaterThan(0);
  const outside: string[] = [];
  const failures: string[] = [];
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(origin)) return route.continue();
    outside.push(url);
    return route.abort("blockedbyclient");
  });
  page.on("pageerror", (e) => failures.push(`page error: ${e.message}`));

  for (const id of ids) {
    for (const [mode, carbon] of Object.entries(THEMES)) {
      await page.goto(`${origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=theme:${mode}`, { waitUntil: "networkidle" });
      await page.waitForFunction(() => document.querySelector("#storybook-root")?.childElementCount, null, { timeout: 15000 });
      const marks = await page.evaluate(() => ({
        attr: document.documentElement.getAttribute("data-carbon-theme"),
        classes: [...document.documentElement.classList].filter((c) => /^cds--(white|g10|g90|g100)$/.test(c)),
        errorShown: document.body.classList.contains("sb-show-errordisplay"),
      }));
      if (marks.attr !== carbon) failures.push(`${id} (${mode}): data-carbon-theme is ${marks.attr}, expected ${carbon}`);
      if (marks.classes.join() !== `cds--${carbon}`) failures.push(`${id} (${mode}): theme classes are [${marks.classes}], expected cds--${carbon}`);
      if (marks.errorShown) failures.push(`${id} (${mode}): the story failed to render`);
    }
  }
  expect.soft(outside, "requests to outside hosts").toEqual([]);
  expect(failures).toEqual([]);
});

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}

test("the built bundle has no Anthropic host, no key name, and no engine or server code", () => {
  const text = files(STATIC).filter((f) => /\.(js|mjs|html|css)$/.test(f));
  const hits: string[] = [];
  for (const f of text) {
    const s = readFileSync(f, "utf8");
    for (const needle of ["api.anthropic.com", "ANTHROPIC_API_KEY"]) if (s.includes(needle)) hits.push(`${path.relative(STATIC, f)}: ${needle}`);
  }
  expect.soft(hits, "forbidden strings in the bundle").toEqual([]);

  const stats = JSON.parse(readFileSync(path.join(STATIC, "preview-stats.json"), "utf8")) as { modules: Array<{ id?: string; name?: string }> };
  const modules = stats.modules.map((m) => m.name ?? m.id ?? "");
  expect(modules.length).toBeGreaterThan(0);
  expect(modules.filter((m) => /(^|\/)(engine\/|lib\/kb\/server|lib\/kb\/demo|lib\/kb\/fixtures\/build|auth\/)/.test(m) && !m.includes("node_modules"))).toEqual([]);
});
