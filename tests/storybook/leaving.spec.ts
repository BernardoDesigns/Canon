/**
 * Leaving the Ask page for another page of the company and coming back (docs/specs/s4b-3-leaving.md), on the built
 * Storybook. Run with `npm run test:storybook`. In the stories the shell's "Wiki" link stands in for any other page, its
 * "Ask" link for the menu, which makes the page again on the server, and `page.goBack()` for the browser's Back button, which
 * brings the page as it was left, with the day and the sign-in it had then. Stories made at noon UTC on November 22, 2026.
 * What is announced is counted here, in the browser, because a play function can't see it.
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
/** From an answer, which has no left nav at this width: the way a link in the page, or the menu on a phone, leaves. */
const leaveAnswer = (root: Locator) => root.getByRole("link", { name: "Wiki", exact: true, includeHidden: true }).evaluate((link: HTMLElement) => link.click());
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
    // The focus isn't sent to the box, and nothing was announced. The shell drops the link's own focus, which is its own follow-up.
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
    await leaveAnswer(root);
    await comeBack(root);
    await expect(root.getByText("Quoted from source").first()).toBeVisible();
    await expect(question(root)).toHaveCount(0);
    // The menu link that was pressed went with the left nav, so the focus is on the answer and not lost.
    await expect(result(root)).toBeFocused();
    await settle(page);
    // The focus moving to the answer says it, and no live region says it a second time.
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

  test("an answer that came while the sign-in panel was showing has the focus when it is first shown, which says it once", async ({ open, page }) => {
    const root = await open("answer-arrived-behind-panel");
    await expect(result(root)).toBeFocused();
    await expect(result(root)).toHaveAccessibleName(`Answer to: ${RETURNS}`);
    await settle(page);
    expect((await said(page)).filter((text) => text.startsWith("Answer to:"))).toHaveLength(0);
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

test.describe("coming back by the browser's Back button, which brings the page as it was left", () => {
  const checks = (page: Page) => page.evaluate(() => (window as unknown as { signInChecks?: number }).signInChecks ?? 0);
  const letGo = (page: Page, what: "releaseHeldReply" | "releaseSignInCheck") => page.evaluate((name) => (window as unknown as Record<string, () => void>)[name]!(), what);
  const panel = (root: Locator, title = "Sign in to get your answer") => root.getByRole("group", { name: title });
  /** Asked while signed in, the session ended on the press, and the page is left and brought back. */
  const endedAndBack = async (root: Locator, page: Page) => {
    await question(root).fill(RETURNS);
    await date(root).pressSequentially("01/10/2026");
    await page.keyboard.press("Tab");
    await ask(root).click();
    await expect(panel(root)).toBeFocused();
    await leave(root);
    await page.goBack();
  };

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

  test("typing straight after Back stays, with the focus, and nothing is asked of the server", async ({ open, page }) => {
    const root = await open("leaving-check-held");
    await question(root).fill(RETURNS);
    await leave(root);
    await page.goBack();
    await expect(question(root)).toHaveValue(RETURNS);
    await question(root).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" XY");
    // Long enough for anything that was asked of the server to have come back and put the page up again.
    await page.waitForTimeout(2500);
    await expect(question(root)).toHaveValue(`${RETURNS} XY`);
    await expect(question(root)).toBeFocused();
    expect(await checks(page)).toBe(0);
  });

  test("a failed sign-in check leaves the panel, with the question, exactly as it was", async ({ open, page }) => {
    const root = await open("leaving-ended-check-fails");
    await endedAndBack(root, page);
    await expect(panel(root)).toContainText(RETURNS);
    await page.waitForTimeout(1000);
    expect(await checks(page)).toBe(1);
    await expect(panel(root)).toContainText(RETURNS);
    await expect(panel(root)).toContainText("January 10, 2026");
    await expect(question(root)).toHaveCount(0);
    await expect(panel(root)).not.toBeFocused();
  });

  test("a check that says no leaves the panel exactly as it was, and says nothing", async ({ open, page }) => {
    const root = await open("leaving-ended-check-no");
    await endedAndBack(root, page);
    await expect(panel(root)).toContainText(RETURNS);
    await page.waitForTimeout(1000);
    expect(await checks(page)).toBe(1);
    await expect(question(root)).toHaveCount(0);
  });

  test("a check still out leaves the panel, and a yes brings the box back with the question and its date, not sent", async ({ open, page }) => {
    const root = await open("leaving-ended-check-held");
    await endedAndBack(root, page);
    await expect(panel(root)).toContainText(RETURNS);
    expect(await checks(page)).toBe(1);
    await page.waitForTimeout(500);
    await expect(question(root)).toHaveCount(0);
    await letGo(page, "releaseSignInCheck");
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(date(root)).toHaveValue("01/10/2026");
    await expect(panel(root)).toHaveCount(0);
    await expect(result(root)).toHaveCount(0);
    await expect(root.getByText("Asking…")).toHaveCount(0);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    // Typed at once, it stays.
    await question(root).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" XY");
    await page.waitForTimeout(1500);
    await expect(question(root)).toHaveValue(`${RETURNS} XY`);
  });

  test("a yes that comes while the focus is on the panel moves it to the box, not the page", async ({ open, page }) => {
    const root = await open("leaving-ended-check-held");
    await endedAndBack(root, page);
    await panel(root).getByRole("button").first().focus();
    await letGo(page, "releaseSignInCheck");
    await expect(panel(root)).toHaveCount(0);
    await expect(question(root)).toBeFocused();
  });

  test("a copy older than the one the menu made moves nothing", async ({ open, page }) => {
    const root = await open("leaving-older-copy");
    await question(root).fill(RETURNS);
    await leave(root);
    await comeBack(root);
    await expect(root.getByRole("group", { name: "Sign in to ask" })).toContainText(RETURNS);
    await leave(root);
    await page.goBack();
    await expect(root.getByRole("group", { name: "Sign in to ask" })).toContainText(RETURNS);
    await page.waitForTimeout(500);
    await expect(question(root)).toHaveCount(0);
  });

  for (const [story, words] of [
    ["leaving-held-error", "This question wasn't answered"],
    ["leaving-held-limit", LIMIT],
    ["leaving-held-wait", "Too many requests"],
  ] as const) {
    test(`a reply that came while away (${story}) is announced once after Back`, async ({ open, page }) => {
      const root = await open(story);
      await question(root).fill(RETURNS);
      await ask(root).click();
      await leave(root);
      await letGo(page, "releaseHeldReply");
      await page.goBack();
      await expect(root.getByText(words).first()).toBeVisible();
      // Long enough for anything that asks the server for the page again to have put it up a second time.
      await page.waitForTimeout(3500);
      expect((await said(page)).filter((text) => text.includes(words))).toHaveLength(1);
      await expect(question(root)).toHaveValue(RETURNS);
    });
  }

  test("a wait that began while I was away is announced with the seconds that are left, as the button shows them", async ({ open, page }) => {
    const root = await open("leaving-held-wait");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await leave(root);
    await letGo(page, "releaseHeldReply");
    await page.waitForTimeout(3000);
    await page.goBack();
    await expect(root.getByRole("button", { name: "Ask again" })).toBeVisible();
    await settle(page);
    const waits = (await said(page)).filter((text) => text.startsWith("You can ask again in"));
    expect(waits).toHaveLength(1);
    // 42 seconds when the reply came, and at least three of them have passed.
    expect(Number(waits[0]?.match(/\d+/)?.[0])).toBeLessThanOrEqual(39);
  });

  test("a session that ended while away: the focus stays where it was, and the panel's title is said once", async ({ open, page }) => {
    const root = await open("leaving-held-signed-out");
    await question(root).fill(RETURNS);
    await ask(root).click();
    await leave(root);
    await letGo(page, "releaseHeldReply");
    await page.goBack();
    await expect(panel(root)).toContainText(RETURNS);
    await expect(panel(root)).not.toBeFocused();
    await page.waitForTimeout(3500);
    await expect(panel(root)).not.toBeFocused();
    expect(await page.evaluate(() => document.activeElement === document.body || !document.querySelector("[role=group]")?.contains(document.activeElement))).toBe(true);
    expect((await said(page)).filter((text) => text === "Sign in to get your answer")).toHaveLength(1);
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
  test("the menu link I press keeps the focus when the page changes", async ({ open, page }) => {
    const root = await open("leaving-idle");
    const wiki = root.getByRole("link", { name: "Wiki", exact: true });
    await wiki.focus();
    await page.keyboard.press("Enter");
    await expect(root.getByRole("heading", { name: "Wiki" })).toBeVisible();
    await expect(wiki).toBeFocused();
  });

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
