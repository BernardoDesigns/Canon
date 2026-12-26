/**
 * The Storybook network-block test (docs/plans/phase-2.md, section 5; plan 7.1).
 * Run with `npm run test:storybook`, which builds storybook-static/ first.
 *
 * - Serves storybook-static/ from a throwaway static server on a random local
 *   port, started and stopped by the fixture in fixtures.ts.
 * - Opens every story in both themes in headless Chromium. Any request to a
 *   non-local host is blocked and recorded; the test fails on any of them,
 *   api.anthropic.com and font servers included.
 * - Winds each story's clock forward once it is drawn, so a request it makes
 *   later comes at once. One test proves that such a request is caught.
 * - Checks each story's <html> carries the requested theme marks.
 * - Scans the built bundle for the Anthropic host, the key's name, and any
 *   module from engine/, lib/kb/server or the fixture builder.
 */
import { expect, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { STATIC, test as base, THEMES } from "./fixtures.ts";

const MODES = Object.keys(THEMES) as (keyof typeof THEMES)[];

function storyIds(): string[] {
  const index = JSON.parse(readFileSync(path.join(STATIC, "index.json"), "utf8")) as { entries: Record<string, { type: string }> };
  return Object.entries(index.entries).filter(([, e]) => e.type === "story").map(([id]) => id);
}

// How far each story's clock is wound forward. Anything it would do in this time, it does at once.
const LATER = 5_000;

// The clock goes in before any other script, so none keeps a timer that the clock can't stop.
const test = base.extend({
  page: async ({ page }, use) => {
    await page.clock.install();
    await use(page);
  },
});

// Outside hosts go to a proxy that isn't there, so nothing leaves. `page.route` would block them too, but it turns off the browser's cache.
test.use({ proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" } });

/** Opens each story in both themes. Returns the outside requests they made and what was wrong with them. */
async function walk(page: Page, origin: string, openStory: (id: string, mode: keyof typeof THEMES) => Promise<void>, ids: string[]) {
  const outside: string[] = [];
  const failures: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(`${origin}/`) && !/^(data|blob):/.test(url)) outside.push(url);
  });
  page.on("pageerror", (e) => failures.push(`page error: ${e.message}`));

  for (const id of ids) {
    for (const mode of MODES) {
      const carbon = THEMES[mode];
      // Waits for the story's own steps too. Some press Back, and a Back that lands while the next story loads cancels it.
      await openStory(id, mode);
      await page.waitForFunction(() => document.querySelector("#storybook-root")?.childElementCount, null, { timeout: 15000 });
      // Not `networkidle`: it counts from the last file loaded, so it let go before a request made half a second after the story was drawn.
      await page.clock.runFor(LATER);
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
  return { outside, failures };
}

// In parts that run side by side: as one test it kept a single worker busy for nine minutes, most of them after the rest had finished.
const PARTS = 8;
test.describe.configure({ mode: "parallel" });

for (let part = 0; part < PARTS; part++) test(`every story, in both themes, makes no outside request, carries the requested theme marks and shows no stray brace (${part + 1} of ${PARTS})`, async ({ page, origin, openStory }) => {
  const ids = storyIds().filter((_, i) => i % PARTS === part);
  expect(ids.length).toBeGreaterThan(0);
  // One page load per story and theme, so the time allowed grows with the stories.
  test.setTimeout(ids.length * MODES.length * 5_000);
  const { outside, failures } = await walk(page, origin, openStory, ids);
  expect.soft(outside, "requests to outside hosts").toEqual([]);
  expect(failures).toEqual([]);
});

test("a request to an outside host is caught, also when a story makes it long after it is drawn", async ({ page, origin, openStory }) => {
  // Counted from the end of the story's own steps, as `openStory` does. "two-timers" waits for one timer inside another.
  await page.addInitScript(() => {
    type Channel = { on: (event: string, listener: () => void) => void };
    const w = window as unknown as { __STORYBOOK_ADDONS_CHANNEL__?: Channel };
    const ask = (when: string) => void fetch(`https://outside.example/${when}/${new URLSearchParams(location.search).get("id")}/${document.documentElement.getAttribute("data-carbon-theme")}`).catch(() => {});
    const timer = setInterval(() => {
      if (!w.__STORYBOOK_ADDONS_CHANNEL__) return;
      clearInterval(timer);
      w.__STORYBOOK_ADDONS_CHANNEL__.on("storyFinished", () => {
        ask("at-once");
        setTimeout(() => ask("half-a-second"), 500);
        setTimeout(() => ask("four-seconds"), 4_000);
        setTimeout(() => setTimeout(() => ask("two-timers"), 500), 500);
      });
    }, 5);
  });
  const ids = storyIds().slice(0, 3);
  const { outside, failures } = await walk(page, origin, openStory, ids);
  // Each once from every page load, so none was lost when the next story opened.
  const expected = ids.flatMap((id) => MODES.flatMap((mode) => ["at-once", "half-a-second", "four-seconds", "two-timers"].map((when) => `https://outside.example/${when}/${id}/${THEMES[mode]}`)));
  expect([...outside].sort()).toEqual(expected.sort());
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
