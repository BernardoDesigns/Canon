/**
 * Leaving the Ask page for another page of the company and coming back (docs/specs/s4b-3-leaving.md), on the built
 * Storybook. Run with `npm run test:storybook`. In the stories the shell's "Wiki" link stands in for any other page, and its
 * "Ask" link for the menu or the browser's Back button, which hands the page the old `today` and `signedIn` before the
 * server's. The stories stop the clock at noon UTC on
 * November 22, 2026. What is announced is counted here, in the browser, because a play function can't see it.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const RETURNS = "How many days do I have to return something?";
const NEXT_DAY = Date.parse("2026-11-23T00:00:00Z");
const LIMIT = "You've asked today's 25 questions.";

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // Every message a live region comes to hold, in order, so that "once" and "nothing" can be counted.
    await page.addInitScript(() => {
      const w = window as unknown as { said: string[] };
      w.said = [];
      const last = new WeakMap<Element, string>();
      new MutationObserver(() => {
        for (const region of document.querySelectorAll("[role=status], [role=alert]")) {
          const text = region.textContent?.trim() ?? "";
          if (text && last.get(region) !== text) w.said.push(text);
          last.set(region, text);
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    // A play function that throws is logged and the story still finishes, so the fixture's own wait would pass: read the log.
    const played: string[] = [];
    page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && played.push(message.text()));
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
const result = (root: Locator) => root.getByRole("group", { name: /^(Answer to|Result)/ });
/** The shell's own links, as the menu has them: Wiki leaves the page, Ask comes back to it. */
const leave = (root: Locator) => root.getByRole("link", { name: "Wiki", exact: true }).click();
const comeBack = (root: Locator) => root.getByRole("link", { name: "Ask", exact: true }).click();
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);
const setClock = (page: Page, at: number) => page.evaluate((now) => void (Date.now = () => now), at);
/** Long enough for an announcement that waits half a second to have been made. */
const settle = (page: Page) => page.waitForTimeout(1500);

test.describe("a typed question", () => {
  test("is still there when I come back, with its date, and nothing was sent", async ({ open, page }) => {
    const root = await open("leaving-idle");
    await question(root).fill(RETURNS);
    await date(root).pressSequentially("01/10/2026");
    await page.keyboard.press("Tab");
    await leave(root);
    await expect(question(root)).toHaveCount(0);
    await comeBack(root);
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(date(root)).toHaveValue("01/10/2026");
    await expect(result(root)).toHaveCount(0);
    await expect(root.getByText("Asking…")).toHaveCount(0);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    // Nothing new moved the focus, and nothing was announced.
    await expect(question(root)).not.toBeFocused();
    expect(await said(page)).toEqual([]);
  });

  test("is gone after the browser's own reload, and nothing was saved in the browser", async ({ open, page }) => {
    const root = await open("leaving-idle");
    await question(root).fill(RETURNS);
    await leave(root);
    await comeBack(root);
    await expect(question(root)).toHaveValue(RETURNS);
    expect(await page.evaluate(() => [sessionStorage.length, localStorage.length])).toEqual([0, 0]);
    await page.reload();
    await expect(question(root)).toBeVisible();
    await expect(question(root)).toHaveValue("");
  });

  test("is not shown under another company, and switching back brings nothing back", async ({ open }) => {
    const root = await open("company-switcher");
    await question(root).fill(RETURNS);
    await root.getByRole("button", { name: "Switch company" }).click();
    await expect(root.getByText("Ask Brightwater Labs a question.")).toBeVisible();
    await expect(question(root)).toHaveValue("");
    await root.getByRole("button", { name: "Switch company" }).click();
    await expect(root.getByText("Ask Halden Goods a question.")).toBeVisible();
    await expect(question(root)).toHaveValue("");
  });
});

test.describe("a question that is waiting", () => {
  test("still says Asking… when I come back, and was not sent again", async ({ open }) => {
    const root = await open("still-waiting-on-return");
    await expect(root.getByText("Asking…")).toBeVisible();
    await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
    await expect(result(root)).toHaveCount(0);
  });

  test("says Still working counted from when it was sent", async ({ open }) => {
    const root = await open("still-working-on-return");
    await expect(root.getByText(/^Still working/)).toBeVisible();
  });
});

test.describe("an answer or a failure that came while I was away", () => {
  test("the answer is there, announced once by its name, and the focus stays", async ({ open, page }) => {
    const root = await open("answer-arrived-while-away");
    await expect(result(root)).toHaveAccessibleName(`Answer to: ${RETURNS}`);
    await expect(root.getByText("Quoted from source").first()).toBeVisible();
    await expect(result(root)).not.toBeFocused();
    await settle(page);
    const heard = await said(page);
    expect(heard.filter((text) => text === `Answer to: ${RETURNS}`)).toHaveLength(1);
    // Coming back did not say Asking… again.
    expect(heard.filter((text) => text === "Asking…").length).toBeLessThanOrEqual(1);
  });

  test("the failure's message and its buttons are there, announced once", async ({ open, page }) => {
    const root = await open("failed-while-away");
    await expect(root.getByText("This question wasn't answered")).toBeVisible();
    await expect(root.getByRole("button", { name: "Ask again" })).toBeVisible();
    await expect(root.getByRole("button", { name: "Copy for a person" })).toBeVisible();
    await expect(result(root)).not.toBeFocused();
    await settle(page);
    expect((await said(page)).filter((text) => text.includes("This question wasn't answered"))).toHaveLength(1);
  });

  test("an answer I had already seen is there and nothing is announced", async ({ open, page }) => {
    const root = await open("leaving-idle");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(result(root)).toBeFocused();
    await settle(page);
    await leave(root);
    await comeBack(root);
    await expect(root.getByText("Quoted from source").first()).toBeVisible();
    await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
    await expect(result(root)).not.toBeFocused();
    await settle(page);
    // The focus moving to the answer said it, and coming back says nothing by name.
    expect((await said(page)).filter((text) => text.startsWith("Answer to:"))).toHaveLength(0);
  });

  test("a failure I had already seen is there and is not announced a second time", async ({ open, page }) => {
    const root = await open("leaving-failed");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(root.getByText("This question wasn't answered")).toBeVisible();
    await settle(page);
    await leave(root);
    await comeBack(root);
    await expect(root.getByText("This question wasn't answered")).toBeVisible();
    await expect(root.getByRole("button", { name: "Ask again" })).toBeVisible();
    await settle(page);
    expect((await said(page)).filter((text) => text.includes("This question wasn't answered"))).toHaveLength(1);
    // And no polite live region holds it: a card that comes back is not a region that is read again.
    await expect(root.locator("[role=log]:not([aria-live=off]), [aria-live=polite]", { hasText: "This question wasn't answered" })).toHaveCount(0);
  });

  test("an answer that came while the sign-in panel was showing is announced when it is first shown", async ({ open, page }) => {
    await open("answer-arrived-behind-panel");
    await settle(page);
    expect((await said(page)).filter((text) => text === `Answer to: ${RETURNS}`)).toHaveLength(1);
  });

  test("the wait after too many requests has kept counting", async ({ open }) => {
    const root = await open("wait-kept");
    await expect(root.getByRole("button", { name: /^Ask again/ })).toHaveAttribute("aria-disabled", "true");
  });
});

test.describe("the daily limit", () => {
  test("is still said, with Ask off and Copy for a person beside it, and lifts when it would have", async ({ open, page }) => {
    const root = await open("leaving-daily-limit");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(root.getByText(LIMIT)).toBeVisible();
    await settle(page);
    await leave(root);
    await comeBack(root);
    await expect(root.getByText(LIMIT)).toBeVisible();
    await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
    await expect(root.getByRole("button", { name: "Copy for a person" })).toBeVisible();
    await expect(question(root)).toHaveValue(RETURNS);
    await settle(page);
    // The message was announced when it came, and not again on return.
    expect((await said(page)).filter((text) => text.includes(LIMIT))).toHaveLength(1);
    // The clock passes midnight UTC with the page open, as it would have if I had stayed.
    await setClock(page, NEXT_DAY);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    await expect(root.getByText(LIMIT)).toHaveCount(0);
  });

  test("is gone when midnight passed while I was away, and Today is the new day", async ({ open, page }) => {
    const root = await open("leaving-daily-limit");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await expect(root.getByText(LIMIT)).toBeVisible();
    await settle(page);
    await leave(root);
    await setClock(page, NEXT_DAY);
    await comeBack(root);
    await expect(root.getByText(LIMIT)).toHaveCount(0);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(date(root)).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
    await settle(page);
    expect(await said(page)).not.toContain("You can ask again now.");
  });
});

test.describe("the sign-in panel", () => {
  test("still holds the question, and the focus is left where it was", async ({ open }) => {
    const root = await open("sign-in-panel-kept");
    const panel = root.getByRole("group", { name: "Sign in to get your answer" });
    await expect(panel).toContainText(RETURNS);
    await expect(panel).not.toBeFocused();
  });

  test("gives the box back, with the question and its date and not sent, after signing in from another tab", async ({ open }) => {
    const root = await open("signed-in-elsewhere");
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(date(root)).toHaveValue("01/10/2026");
    await expect(root.getByRole("group", { name: "Sign in to get your answer" })).toHaveCount(0);
  });
});

test.describe("coming back by the browser's Back button, which hands the page the old values first", () => {
  test("a session that is still ended keeps the panel, and the box never shows in between", async ({ open }) => {
    await open("back-while-still-signed-out");
  });

  test("after midnight UTC, Today is the new day", async ({ open }) => {
    await open("back-after-midnight");
  });

  test("signed in from another tab, the box is back", async ({ open }) => {
    await open("back-signed-in-from-another-tab");
  });

  test("the panel of an emptied box keeps the sent question for when the box is back", async ({ open }) => {
    await open("panel-of-emptied-box-kept");
  });
});

test.describe("what was left in the fields", () => {
  test("an edit beside an answer is not selected over", async ({ open }) => {
    await open("edit-beside-answer-kept");
  });

  test("text the date field can't read leaves the last sent date, or today when none was sent", async ({ open }) => {
    await open("unreadable-date-kept");
    await open("unreadable-date-never-sent-kept");
  });
});

test.describe("by keyboard and on a phone", () => {
  test("leaving and coming back by keyboard alone keeps the question, with no sideways scroll at 375px", async ({ open, page }) => {
    const root = await open("leaving-idle");
    await question(root).focus();
    await page.keyboard.type(RETURNS);
    await root.getByRole("link", { name: "Wiki", exact: true }).focus();
    await page.keyboard.press("Enter");
    await root.getByRole("link", { name: "Ask", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(question(root)).toHaveValue(RETURNS);
    await question(root).focus();
    await page.keyboard.press("Tab");
    await expect(date(root)).toBeFocused();
    await page.setViewportSize({ width: 375, height: 667 });
    await open("typed-question-kept");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
