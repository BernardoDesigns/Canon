/**
 * The Ask page's two steps (docs/specs/ask-two-steps.md), on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/ask-steps.spec.ts`. The promises' `Kept when:` words are asserted here.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { openSources, sourcesLine, test as base } from "./fixtures.ts";

const RETURNS = "How many days do I have to return something?";
const PHONE = { width: 375, height: 667 };
const QUOTE_MIN = 320;

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // A play function that throws is logged and the story still finishes, so read the log.
    const played: string[] = [];
    page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && played.push(message.text().slice(0, 300)));
    await use(async (state) => {
      await openStory(`ask-live-page--${state}`);
      expect(played, `the ${state} story's play function`).toEqual([]);
      return page.locator("#storybook-root");
    });
  },
});

const question = (root: Locator) => root.getByRole("textbox", { name: "Your question" });
const date = (root: Locator) => root.getByLabel("Date");
const ask = (root: Locator) => root.getByRole("button", { name: "Ask", exact: true });
const answer = (root: Locator) => root.getByRole("group", { name: /^Answer to/ });
const another = (root: Locator) => root.getByRole("button", { name: "Ask another question" });
const nav = (page: Page) => page.getByRole("navigation", { name: "Sections" });
/** Where each quote stands, once the sources are opened. */
const quotes = async (root: Locator) => {
  await openSources(answer(root));
  return Promise.all((await answer(root).locator("figure").all()).map(async (quote) => (await quote.boundingBox())!));
};
const sideways = (page: Page) => page.evaluate(() => document.scrollingElement!.scrollWidth - document.documentElement.clientWidth);

test.describe("the promises", () => {
  // Promise: you do need to see the two next to each other.
  test("two quotes stand next to each other, and each is a quote from source", async ({ open }) => {
    const root = await open("low-confidence");
    const [first, second] = await quotes(root);
    expect(second!.y).toBeCloseTo(first!.y, 0);
    expect(second!.x).toBeGreaterThanOrEqual(first!.x + first!.width);
    await expect(answer(root).getByText("Quoted from source")).toHaveCount(2);
  });

  // Promise: the user has to select something before they see the queue.
  test("nothing but the question shows until it is asked, and then nothing but the answer", async ({ open, page }) => {
    const root = await open("idle");
    await expect(root.getByText("Your question")).toBeVisible();
    await expect(answer(root)).toHaveCount(0);
    await expect(nav(page)).toBeVisible();
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(answer(root)).toBeFocused();
    await expect(question(root)).toHaveCount(0);
    await expect(ask(root)).toHaveCount(0);
    await expect(nav(page)).toBeHidden();
  });
});

test.describe("step 1", () => {
  test("stays while Canon works and when there is no answer", async ({ open, page }) => {
    for (const state of ["pending", "failed", "network-error", "too-many-requests", "daily-limit-reached"]) {
      const root = await open(state);
      // While Canon works, the question is a heading in place of the box.
      await expect(state === "pending" ? root.getByRole("heading", { level: 1, name: RETURNS }) : question(root), state).toBeVisible();
      await expect(nav(page), state).toBeVisible();
      await expect(another(root), state).toHaveCount(0);
    }
    for (const state of ["signed-out", "session-ended"]) {
      const root = await open(state);
      await expect(root.getByRole("group", { name: /^Sign in/ }), state).toBeVisible();
      await expect(nav(page), state).toBeVisible();
    }
  });
});

test.describe("step 2", () => {
  test("opens for an answer and for no clause, at the top, under one main heading", async ({ open, page }) => {
    for (const [state, title] of [["answered-today", RETURNS], ["handed-off", /./]] as const) {
      const root = await open(state);
      await expect(answer(root), state).toBeFocused();
      await expect(root.getByRole("heading", { level: 1 }), state).toHaveCount(1);
      await expect(answer(root).getByRole("heading", { level: 1 }), state).toHaveText(title);
      await expect(another(root), state).toBeInViewport();
      expect(await page.evaluate(() => window.scrollY), state).toBe(0);
    }
  });

  test("the page takes the left nav's room, and gives it back", async ({ open, page }) => {
    const root = await open("answered-today");
    const main = page.locator("#main-content");
    expect((await main.boundingBox())!.x).toBe(0);
    await another(root).click();
    await expect(nav(page)).toBeVisible();
    expect(await main.evaluate((el) => parseFloat(getComputedStyle(el).marginInlineStart))).toBeGreaterThan(0);
  });

  test("on a phone the menu button is there on both steps, and the quotes stack", async ({ open, page }) => {
    await page.setViewportSize(PHONE);
    const root = await open("low-confidence");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    const [first, second] = await quotes(root);
    expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(nav(page).getByRole("link", { name: "Wiki" })).toBeVisible();
    await page.keyboard.press("Escape");
    await another(root).click();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  });

  test("quotes are side by side only when each has 20rem", async ({ open, page }) => {
    for (const width of [375, 600, 700, 768, 900, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const all = await quotes(await open("four-citations"));
      const beside = all.some((quote) => all.some((other) => other !== quote && Math.abs(other.y - quote.y) < 1));
      if (beside) for (const quote of all) expect(quote.width, `${width}px`).toBeGreaterThanOrEqual(QUOTE_MIN - 1);
      expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("a clause opens beside it, the quotes stay whole, and closing returns to the quote", async ({ open, page }) => {
    const root = await open("clause-in-panel");
    const panel = root.getByRole("complementary", { name: "Clause" });
    await expect(panel).toBeVisible();
    await expect(nav(page)).toBeHidden();
    expect((await page.locator("#main-content").boundingBox())!.x).toBe(0);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    const [shown, edge] = [(await answer(root).boundingBox())!, (await panel.boundingBox())!];
    expect(shown.x + shown.width).toBeLessThanOrEqual(edge.x);
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(root.getByRole("link", { name: "Returns window, version 2" })).toBeFocused();
  });

  test("the step changes at once", async ({ open, page }) => {
    await open("idle");
    await expect(nav(page)).toHaveCSS("transition-duration", "0s");
    await expect(page.locator("#main-content")).toHaveCSS("transition-duration", "0s");
  });
});

test.describe("going back", () => {
  for (const [how, goBack] of [
    ["Ask another question", (root: Locator) => another(root).click()],
    ["the browser's Back button", (_: Locator, page: Page) => page.goBack()],
  ] as const) {
    test(`${how} returns to the question with its date, and the focus is in the box`, async ({ open, page }) => {
      const root = await open("answered-past-date");
      const url = page.url();
      await goBack(root, page);
      await expect(question(root)).toBeFocused();
      await expect(question(root)).toHaveValue(RETURNS);
      await expect(date(root)).toHaveValue("01/10/2026");
      await expect(answer(root)).toHaveCount(0);
      // Selected, so that the next question can be typed over it.
      expect(await question(root).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, RETURNS.length]);
      expect(page.url()).toBe(url);
    });
  }

  test("a double press goes back one step, not out of the page", async ({ open, page }) => {
    const root = await open("answered-today");
    await another(root).evaluate((button: HTMLButtonElement) => (button.click(), button.click()));
    await expect(question(root)).toBeFocused();
    await page.waitForTimeout(300);
    await expect(question(root)).toBeVisible();
  });

  test("the browser's Forward button opens the answer again", async ({ open, page }) => {
    const root = await open("answered-today");
    await page.goBack();
    await expect(question(root)).toBeFocused();
    await page.goForward();
    await expect(answer(root)).toBeFocused();
  });

  test("closing the phone's menu with Escape stays on the answer", async ({ open, page }) => {
    await page.setViewportSize(PHONE);
    const root = await open("answered-today");
    const url = page.url();
    await page.getByRole("button", { name: "Open menu" }).click();
    await nav(page).getByRole("link", { name: "Wiki" }).focus();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    await page.waitForTimeout(300);
    await expect(answer(root)).toBeVisible();
    expect(page.url()).toBe(url);
    await page.goBack();
    await expect(question(root)).toBeFocused();
  });

  test("Skip to main content stays on the step, and Back still goes to the question", async ({ open, page }) => {
    const root = await open("answered-today");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    for (const press of ["first", "second"]) {
      await skip.focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      await expect(answer(root), press).toBeVisible();
    }
    await page.goBack();
    await expect(question(root)).toBeFocused();
    await skip.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await expect(question(root)).toBeVisible();
  });

  test("Back from the second answer goes to the question, once for each time an answer opened", async ({ open, page }) => {
    const root = await open("back-on-step-one");
    await question(root).fill("Another one?");
    await ask(root).click();
    await expect(answer(root)).toBeFocused();
    await page.goBack();
    await expect(question(root)).toHaveValue("Another one?");
  });

  test("the same question and date open the answer already there, and send nothing", async ({ open }) => {
    // The story's play function counts what was sent.
    await expect(answer(await open("same-question-again"))).toBeFocused();
  });

  test("leaving from the answer and coming back is the answer, and from the question is the question", async ({ open }) => {
    const root = await open("leaving-idle");
    const [wiki, askLink] = [root.getByRole("link", { name: "Wiki", exact: true }), root.getByRole("link", { name: "Ask", exact: true })];
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(answer(root)).toBeFocused();
    await another(root).click();
    await wiki.click();
    await askLink.click();
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(answer(root)).toHaveCount(0);
    await ask(root).click();
    await expect(answer(root)).toBeFocused();
    // The left nav is hidden here, so the page is left the way a phone's menu does it.
    await root.getByRole("link", { name: "Wiki", exact: true, includeHidden: true }).evaluate((link: HTMLElement) => link.click());
    await expect(root.getByRole("heading", { name: "Wiki" })).toBeVisible();
    await askLink.click();
    await expect(answer(root)).toBeVisible();
    await expect(question(root)).toHaveCount(0);
    // Back is the question, from here too.
    await another(root).click();
    await expect(question(root)).toHaveValue(RETURNS);
  });

  test("switching company starts at the question", async ({ open }) => {
    const root = await open("company-switcher");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(answer(root)).toBeFocused();
    await root.getByRole("button", { name: "Switch company" }).click();
    await expect(question(root)).toHaveValue("");
    await expect(answer(root)).toHaveCount(0);
  });
});

test.describe("the demo", () => {
  const list = (root: Locator) => root.getByRole("group", { name: "Suggested questions" });
  const all = (root: Locator) => root.getByRole("button", { name: "All questions" });
  const REFUND = "How long does it take to get my refund after you receive my return?";

  test("the list and why nothing can be typed show first, then only the answer", async ({ page, openStory }) => {
    await openStory("ask-demo-page--ready");
    const root = page.locator("#storybook-root");
    await expect(root.getByText("You can't type your own here, because no AI model runs in the demo.")).toBeVisible();
    await expect(nav(page)).toBeVisible();
    await list(root).getByRole("button", { name: `${REFUND} As of November 22, 2026` }).click();
    await expect(answer(root)).toBeFocused();
    await expect(list(root)).toHaveCount(0);
    await expect(nav(page)).toBeHidden();
    await expect(root.getByRole("heading", { level: 1 })).toHaveCount(1);
    const [first, second] = await quotes(root);
    expect(second!.y).toBeCloseTo(first!.y, 0);
  });

  test("loading and a failure show above the list, and loading is in view from far down it", async ({ page, openStory }) => {
    await page.setViewportSize(PHONE);
    const root = page.locator("#storybook-root");
    await openStory("ask-demo-page--failed");
    expect((await root.getByRole("group", { name: "Result" }).boundingBox())!.y).toBeLessThan((await list(root).boundingBox())!.y);
    await openStory("ask-demo-page--answer-late");
    await root.getByRole("button", { name: "Show all" }).click();
    await list(root).getByRole("listitem").getByRole("button").last().click();
    const loading = root.getByText("Loading the recorded answer");
    await expect(loading).toBeInViewport();
    const header = (await page.locator("header.cds--header").boundingBox())!;
    expect((await loading.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    await expect(answer(root)).toBeFocused({ timeout: 3000 });
  });

  for (const [how, goBack] of [
    ["All questions", (root: Locator) => all(root).click()],
    ["the browser's Back button", (_: Locator, page: Page) => page.goBack()],
  ] as const) {
    test(`${how} returns to the list as it was, with the focus on the question picked`, async ({ page, openStory }) => {
      await openStory("ask-demo-page--ready");
      const root = page.locator("#storybook-root");
      await root.getByRole("button", { name: "Show all" }).click();
      const picked = list(root).getByRole("listitem").getByRole("button").last();
      const name = await picked.innerText();
      await picked.click();
      await expect(answer(root)).toBeFocused();
      await goBack(root, page);
      await expect(picked).toBeFocused();
      expect(await picked.innerText()).toBe(name);
      await expect(picked).toBeInViewport();
      await expect(answer(root)).toHaveCount(0);
      await expect(root.getByRole("status").filter({ hasText: "The suggested questions are here." })).toHaveCount(0);
    });
  }

  test("back from a clause's page, All questions finds a question that only Show all shows", async ({ page, openStory }) => {
    await page.setViewportSize(PHONE);
    await openStory("clause-clause-page--ask-page");
    const root = page.locator("#storybook-root");
    await root.getByRole("button", { name: "Show all" }).click();
    await list(root).getByRole("button", { name: "When will my sofa ship?" }).click();
    await openSources(answer(root));
    await answer(root).getByRole("link", { name: /, version \d$/ }).first().click();
    await root.getByRole("link", { name: "Back to your answer" }).click();
    await expect(answer(root)).toBeVisible();
    await all(root).click();
    await expect(list(root).getByRole("button", { name: "When will my sofa ship?" })).toBeFocused();
  });
});

test("by keyboard alone: ask, open a clause, close it, go back and ask again", async ({ open, page }) => {
  const root = await open("idle");
  await question(root).focus();
  await page.keyboard.type(RETURNS);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(answer(root)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sourcesLine(root)).toBeFocused();
  await page.keyboard.press("Enter");
  const link = root.getByRole("link", { name: "Returns window, version 2" });
  for (let i = 0; i < 10 && !(await link.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(root.getByRole("complementary", { name: "Clause" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(link).toBeFocused();
  for (let i = 0; i < 10 && !(await another(root).evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(question(root)).toBeFocused();
});
