/**
 * The Ask page's left edge and the shelf beside the question (docs/specs/ask-shelf.md), on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/ask-shelf.spec.ts`.
 */
import { expect, type Page } from "@playwright/test";
import { openSources, test } from "./fixtures.ts";

const WIDE = { width: 1440, height: 900 };
const OTHERS = ["wiki-wiki-page--default", "review-review-page--default", "evals-evals-page--default"];
const shelf = (page: Page) => page.locator("[data-shelf]");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const edge = async (page: Page) => (await heading(page).boundingBox())!.x;
const sideways = (page: Page) => page.evaluate(() => document.scrollingElement!.scrollWidth - document.documentElement.clientWidth);

test.describe("the left edge", () => {
  for (const viewport of [WIDE, { width: 1920, height: 1080 }, { width: 1056, height: 760 }]) {
    test(`is the same on Ask as on the Wiki, Review and Evals at ${viewport.width}px`, async ({ openStory, page }) => {
      await page.setViewportSize(viewport);
      await openStory("ask-live-page--idle");
      const [x, y] = [await edge(page), (await heading(page).boundingBox())!.y];
      for (const id of OTHERS) {
        await openStory(id);
        expect(await edge(page), id).toBeCloseTo(x, 0);
        expect((await heading(page).boundingBox())!.y, id).toBeCloseTo(y, 0);
      }
    });
  }

  test("stays where it was when the answer opens", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    await openStory("ask-live-page--idle");
    const x = await edge(page);
    await openStory("ask-live-page--answered-today");
    expect(await edge(page)).toBeCloseTo(x, 0);
  });

  test("gives way to an open clause before the answer gets narrower", async ({ openStory, page }) => {
    await page.setViewportSize({ width: 1056, height: 760 });
    await openStory("ask-live-page--answered-today");
    const answer = page.getByRole("group", { name: /^Answer to/ });
    await openSources(answer);
    await answer.locator("figure").getByRole("link").first().click();
    const panel = page.getByRole("complementary", { name: "Clause" });
    await expect(panel).toBeVisible();
    await expect.poll(() => edge(page)).toBeLessThan(40);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("the shelf", () => {
  test("has a book for each of the company's own policies, and is hidden from screen readers", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    for (const [id, books] of [["ask-live-page--idle", 9], ["ask-demo-page--ready", 9], ["ask-demo-page--brightwater-ready", 7]] as const) {
      await openStory(id);
      await expect(shelf(page).locator("rect"), id).toHaveCount(books);
      await expect(shelf(page), id).toHaveAttribute("aria-hidden", "true");
    }
  });

  test("never reaches the form, and never makes the page scroll", async ({ openStory, page }) => {
    for (const viewport of [{ width: 1312, height: 760 }, WIDE, { width: 1440, height: 520 }, { width: 2560, height: 1440 }]) {
      await page.setViewportSize(viewport);
      await openStory("ask-live-page--idle");
      const form = (await page.getByRole("textbox", { name: "Your question" }).boundingBox())!;
      const drawn = (await shelf(page).locator("svg").boundingBox())!;
      expect(drawn.x, `${viewport.width}px`).toBeGreaterThan(form.x + form.width);
      expect(drawn.y + drawn.height, `${viewport.width}px`).toBeCloseTo(viewport.height, 0);
      expect(await sideways(page), `${viewport.width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("is not there on a narrower window, on an answer, signed out, or when the rules fail to load", async ({ openStory, page }) => {
    for (const [id, viewport] of [
      ["ask-live-page--idle", { width: 1311, height: 760 }],
      ["ask-live-page--idle", { width: 375, height: 667 }],
      ["ask-live-page--answered-today", WIDE],
      ["ask-live-page--signed-out", WIDE],
      ["ask-live-page--no-shelf", WIDE],
    ] as const) {
      await page.setViewportSize(viewport);
      await openStory(id);
      await expect(heading(page)).toBeVisible();
      await page.waitForTimeout(300); // long enough for a shelf to have come
      await expect(shelf(page), `${id} at ${viewport.width}px`).toHaveCount(0);
    }
  });

  test("comes when the window gets wide enough", async ({ openStory, page }) => {
    await page.setViewportSize({ width: 1056, height: 760 });
    await openStory("ask-live-page--idle");
    await expect(shelf(page)).toHaveCount(0);
    await page.setViewportSize(WIDE);
    await expect(shelf(page)).toBeVisible();
    await page.setViewportSize({ width: 1056, height: 760 });
    await expect(shelf(page)).toBeHidden();
  });
});
