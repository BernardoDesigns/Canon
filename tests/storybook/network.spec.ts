/**
 * The Storybook network-block test (docs/plans/phase-2.md, section 5; plan 7.1).
 * Run with `npm run test:storybook`, which builds storybook-static/ first.
 *
 * - Serves storybook-static/ from a throwaway static server on a random local
 *   port, started and stopped by the fixture in fixtures.ts.
 * - Opens every story in both themes in headless Chromium. Any request to a
 *   non-local host is blocked and recorded; the test fails on any of them,
 *   api.anthropic.com and font servers included.
 * - Checks each story's <html> carries the requested theme marks.
 * - Scans the built bundle for the Anthropic host, the key's name, and any
 *   module from engine/, lib/kb/server or the fixture builder.
 */
import { expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { STATIC, test, THEMES } from "./fixtures.ts";

const MODES = Object.keys(THEMES) as (keyof typeof THEMES)[];

function storyIds(): string[] {
  const index = JSON.parse(readFileSync(path.join(STATIC, "index.json"), "utf8")) as { entries: Record<string, { type: string }> };
  return Object.entries(index.entries).filter(([, e]) => e.type === "story").map(([id]) => id);
}

// In parts that run side by side: as one test it kept a single worker busy for nine minutes, most of them after the rest had finished.
const PARTS = 8;
test.describe.configure({ mode: "parallel" });

for (let part = 0; part < PARTS; part++) test(`every story, in both themes, makes no outside request, carries the requested theme marks and shows no stray brace (${part + 1} of ${PARTS})`, async ({ page, origin, openStory }) => {
  const ids = storyIds().filter((_, i) => i % PARTS === part);
  expect(ids.length).toBeGreaterThan(0);
  // One page load per story and theme, so the time allowed grows with the stories.
  test.setTimeout(ids.length * MODES.length * 5_000);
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
    for (const mode of MODES) {
      const carbon = THEMES[mode];
      // Waits for the story's own steps too. Some press Back, and a Back that lands while the next story loads cancels it.
      await openStory(id, mode);
      await page.waitForLoadState("networkidle");
      await page.waitForFunction(() => document.querySelector("#storybook-root")?.childElementCount, null, { timeout: 15000 });
      const marks = await page.evaluate(() => ({
        attr: document.documentElement.getAttribute("data-carbon-theme"),
        classes: [...document.documentElement.classList].filter((c) => /^cds--(white|g10|g90|g100)$/.test(c)),
        // A model's reason that ends in an extra "}". The fixtures' recorded run keeps two of them.
        strayBrace: /[.!?]\s*\}/.test(document.querySelector("#storybook-root")?.textContent ?? ""),
        errorShown: document.body.classList.contains("sb-show-errordisplay"),
      }));
      if (marks.attr !== carbon) failures.push(`${id} (${mode}): data-carbon-theme is ${marks.attr}, expected ${carbon}`);
      if (marks.classes.join() !== `cds--${carbon}`) failures.push(`${id} (${mode}): theme classes are [${marks.classes}], expected cds--${carbon}`);
      if (marks.strayBrace) failures.push(`${id} (${mode}): shows a stray closing brace`);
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
