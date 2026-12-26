/**
 * The Playwright fixture the Storybook specs share: a throwaway static server
 * for storybook-static/, on a random local port, started and stopped per
 * worker. Run through `npm run test:storybook`, which builds it first.
 */
import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

export const STATIC = path.resolve("storybook-static");
export const THEMES = { light: "white", dark: "g100" } as const;

const TYPES: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".ico": "image/x-icon",
};

/** `origin` is the server's address. `openStory` shows a story (in light unless told) and waits for its play function, which must not fail. */
export const test = base.extend<{ openStory: (id: string, mode?: keyof typeof THEMES) => Promise<void> }, { origin: string }>({
  openStory: async ({ page, origin }, use) => {
    await page.addInitScript(() => {
      type Channel = { on: (event: string, listener: (finished: { status: string }) => void) => void };
      const w = window as unknown as { __status?: string; __STORYBOOK_ADDONS_CHANNEL__?: Channel };
      const timer = setInterval(() => {
        if (!w.__STORYBOOK_ADDONS_CHANNEL__) return;
        clearInterval(timer);
        w.__STORYBOOK_ADDONS_CHANNEL__.on("storyFinished", ({ status }) => (w.__status = status));
      }, 5);
    });
    await use(async (id, mode = "light") => {
      await page.goto(storyUrl(origin, id, mode));
      const status = await page.waitForFunction(() => (window as unknown as { __status?: string }).__status);
      expect(await status.jsonValue(), `the ${id} story or its play function`).toBe("success");
    });
  },

  origin: [
    async ({}, use) => {
      if (!existsSync(path.join(STATIC, "index.json"))) throw new Error("storybook-static/ is missing. Run `npm run test:storybook`, which builds it first.");
      const server = createServer((req, res) => {
        const url = new URL(req.url ?? "/", "http://local");
        const file = path.join(STATIC, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
        if (!file.startsWith(STATIC) || !existsSync(file) || !statSync(file).isFile()) {
          res.writeHead(404).end();
          return;
        }
        // The files never change while the server runs, so a test that opens many stories loads them once.
        res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "max-age=3600" });
        res.end(readFileSync(file));
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
    { scope: "worker" },
  ],
});

/** One story on its own, in one theme. */
export function storyUrl(origin: string, id: string, mode: keyof typeof THEMES): string {
  return `${origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=theme:${mode}`;
}

/** The line on an answer that opens its sources. */
export const sourcesLine = (root: Page | Locator) => root.getByRole("button", { name: /^(\d+ (sources?|quotes from)|Settled by a person)\b/ });

/** Opens an answer's sources, as a person does before reading a quote, and waits until the card is still. */
export async function openSources(root: Page | Locator) {
  await sourcesLine(root).click();
  await sourcesLine(root).evaluate((line) => Promise.all(line.parentElement!.getAnimations({ subtree: true }).map((motion) => motion.finished)));
}
