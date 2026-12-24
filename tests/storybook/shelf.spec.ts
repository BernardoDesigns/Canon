/**
 * The Ask page's left edge (docs/specs/ask-shelf.md), the shelf on every page and the links to Ask
 * (docs/specs/shelf-everywhere.md), on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/shelf.spec.ts`.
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

/** What is at the middle of the shelf, as a press there would find it with the shelf itself pressable. */
const covered = (page: Page) =>
  shelf(page).evaluate((el) => {
    (el as HTMLElement).style.pointerEvents = "auto";
    const { x, y, width, height } = el.getBoundingClientRect();
    const [first] = document.elementsFromPoint(x + width / 2, y + height / 2);
    (el as HTMLElement).style.pointerEvents = "";
    return !el.contains(first!);
  });

/** Every page, with the narrowest window it has the shelf in. */
const PAGES = [
  ["ask-live-page--idle", 1280],
  ["ask-live-page--answered-today", 1280],
  ["ask-demo-page--ready", 1280],
  ["review-review-page--default", 1280],
  ["review-review-page--sources-disagree", 1280],
  ["evals-evals-page--default", 1280],
  ["evals-evals-page--every-question", 1280],
  ["clause-clause-page--default", 1280],
  ["wiki-wiki-page--default", 1440],
  ["wiki-wiki-page--searching", 1440],
  ["wiki-graph-view--default", 1200],
] as const;

test.describe("the shelf", () => {
  for (const [id, narrowest] of PAGES) {
    test(`stands at one size, clear of the page: ${id}`, async ({ openStory, page }) => {
      for (const viewport of [{ width: narrowest, height: 760 }, { width: 1920, height: 1080 }]) {
        await page.setViewportSize(viewport);
        await openStory(id);
        await expect(shelf(page)).toBeVisible();
        const box = (await shelf(page).boundingBox())!;
        expect([box.width, box.height]).toEqual([232, 320]);
        expect(box.x + box.width).toBeCloseTo(viewport.width - 16, 0);
        expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
        // Nothing of the page with words or a control in it reaches the shelf, wherever the page is scrolled to.
        const reaching = await page.evaluate((left) => {
          const range = document.createRange();
          const walk = document.createTreeWalker(document.querySelector("#main-content")!, NodeFilter.SHOW_TEXT);
          const found: string[] = [];
          for (let node = walk.nextNode(); node; node = walk.nextNode()) {
            if (!node.textContent!.trim() || node.parentElement!.closest("aside, .cds--visually-hidden")) continue;
            range.selectNodeContents(node);
            if (range.getBoundingClientRect().right > left) found.push(node.textContent!);
          }
          for (const el of document.querySelectorAll("#main-content :is(a, button, input, textarea, select, figure, table)")) {
            if (!el.closest("aside") && el.getBoundingClientRect().right > left) found.push(el.outerHTML.slice(0, 80));
          }
          return found;
        }, box.x);
        expect(reaching).toEqual([]);
        expect(await sideways(page)).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize({ width: narrowest - 1, height: 760 });
      await expect(shelf(page)).toBeHidden();
    });
  }

  test("has a book for each of the company's own policies, and is hidden from screen readers", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    for (const [id, books] of [["ask-live-page--idle", 9], ["ask-demo-page--ready", 9], ["ask-demo-page--brightwater-ready", 7]] as const) {
      await openStory(id);
      await expect(shelf(page).locator("rect"), id).toHaveCount(books);
      await expect(shelf(page), id).toHaveAttribute("aria-hidden", "true");
    }
  });

  test("is covered by a clause beside an answer, and is back when it closes", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    await openStory("ask-live-page--clause-in-panel");
    const panel = page.getByRole("complementary", { name: "Clause" });
    await expect(panel).toBeVisible();
    await expect.poll(() => covered(page)).toBe(true);
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(panel).toHaveCount(0);
    expect(await covered(page)).toBe(false);
  });

  test("shows on the Graph view until a rule is pressed", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    await openStory("wiki-graph-view--default");
    await expect(shelf(page)).toBeVisible();
    expect(await covered(page)).toBe(false);
    const rule = page.getByRole("button", { name: "Exchanges" });
    await rule.click();
    const column = page.getByRole("complementary", { name: "The rule's words and links" });
    expect(await column.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    expect(await covered(page)).toBe(true);
    await rule.click();
    await expect(column).toHaveCount(0);
    expect(await covered(page)).toBe(false);
  });

  test("is not there on a phone, or when the rules fail to load", async ({ openStory, page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openStory("ask-live-page--idle");
    await expect(shelf(page)).toHaveCount(0);
    await page.setViewportSize(WIDE);
    await openStory("ask-live-page--no-shelf");
    await page.waitForTimeout(300); // long enough for a shelf to have come
    await expect(shelf(page)).toHaveCount(0);
  });

  test("is not there for someone who opens Canon signed out", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    await openStory("ask-live-page--signed-out");
    await page.waitForTimeout(300); // long enough for a shelf to have come
    await expect(shelf(page)).toHaveCount(0);
  });

  test("fades in once, not each time a page has room for it again", async ({ openStory, page }) => {
    await page.setViewportSize(WIDE);
    await openStory("wiki-wiki-page--default");
    await expect(shelf(page)).toBeVisible();
    await shelf(page).evaluate((el) => Promise.all(el.getAnimations().map((fade) => fade.finished)));
    await page.setViewportSize({ width: 1280, height: 760 });
    await expect(shelf(page)).toBeHidden();
    await page.setViewportSize(WIDE);
    await expect(shelf(page)).toBeVisible();
    expect(await shelf(page).evaluate((el) => el.getAnimations().filter((fade) => fade.playState === "running").length)).toBe(0);
  });

  test("comes when the window gets wide enough", async ({ openStory, page }) => {
    await page.setViewportSize({ width: 1056, height: 760 });
    await openStory("ask-live-page--idle");
    await expect(shelf(page)).toHaveCount(0);
    await page.setViewportSize(WIDE);
    await expect(shelf(page)).toBeVisible();
  });
});

test.describe("Ask first", () => {
  const answer = (page: Page) => page.getByRole("group", { name: /^Answer to/ });
  const box = (page: Page) => page.getByRole("textbox", { name: "Your question" });

  test("the menu starts with Ask, and Canon's name opens it", async ({ openStory, page }) => {
    await openStory("wiki-wiki-page--default");
    await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("link")).toHaveText(["Ask", "Wiki", "Review", "Evals"]);
    await expect(page.getByRole("link", { name: "Canon", exact: true })).toHaveAttribute("href", "/halden-goods/ask");
  });

  test("Canon's name goes from an answer back to its question, and Forward opens the answer again", async ({ openStory, page }) => {
    await openStory("ask-live-page--answered-today");
    await page.getByRole("link", { name: "Canon", exact: true }).click();
    await expect(box(page)).toBeFocused();
    await expect(answer(page)).toHaveCount(0);
    await page.goForward();
    await expect(answer(page)).toBeVisible();
  });

  test("Canon's name still goes to the question after Skip to main content, however often it was used", async ({ openStory, page }) => {
    await openStory("ask-live-page--answered-today");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    for (let press = 0; press < 2; press++) {
      await skip.press("Enter");
      await page.waitForTimeout(300);
    }
    await page.getByRole("link", { name: "Canon", exact: true }).click();
    await expect(box(page)).toBeFocused();
    await expect(answer(page)).toHaveCount(0);
  });

  test("on a phone, so does Ask in the menu", async ({ openStory, page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openStory("ask-live-page--answered-today");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Ask" }).click();
    await expect(box(page)).toBeFocused();
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });
});
