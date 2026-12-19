/**
 * Signing in from the Ask page (docs/specs/s4b-2b-signing-in.md), on the built Storybook. Run with
 * `npm run test:storybook`. The stories answer Auth.js's pages themselves, so these tests hold what
 * the page does around them: the panel, the focus, and the question kept in the tab's own storage.
 */
import { expect, type Locator } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const RETURNS = "How many days do I have to return something?";
const KEY = "canon:ask:kept:halden-goods";

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-live-page--${state}`);
      return page.locator("#storybook-root");
    });
  },
});

const panel = (root: Locator, name: string) => root.getByRole("group", { name });

test("opened signed out, the page has a panel and no box, date or Ask", async ({ open }) => {
  const root = await open("signed-out");
  await expect(panel(root, "Sign in to ask")).toContainText("Live answers are for people on Canon's list. You'll come back to this page.");
  await expect(root.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/api/auth/signin?callbackUrl=%2Fhalden-goods%2Fask");
  await expect(root.getByRole("textbox")).toHaveCount(0);
  await expect(root.getByLabel("Date")).toHaveCount(0);
  await expect(root.getByRole("button", { name: "Ask", exact: true })).toHaveCount(0);
  // Nothing moved the focus when the page opened.
  await expect(panel(root, "Sign in to ask")).not.toBeFocused();
});

test("a session that ends on a press shows the panel with the question and date, and no failure card", async ({ open, page }) => {
  const root = await open("session-ended-with-date");
  const found = panel(root, "Sign in to get your answer");
  await expect(found).toBeFocused();
  await expect(found).toContainText("You were signed out, so this wasn't answered. It will be in the box when you come back.");
  await expect(found).toContainText(RETURNS);
  await expect(found).toContainText("As of January 10, 2026");
  await expect(root.locator("article")).toHaveCount(0);
  await expect(root.getByRole("textbox")).toHaveCount(0);
  // Heard once: the focus reads its name and description, and nothing in it announces on its own.
  await expect(found).toHaveAccessibleDescription("You were signed out, so this wasn't answered. It will be in the box when you come back.");
  await expect(found.locator("[role=alert], [role=status][aria-live], [aria-live=assertive]")).toHaveCount(0);
  // The actions, in order, by keyboard: Sign in, then Copy for a person.
  await page.keyboard.press("Tab");
  await expect(root.getByRole("link", { name: "Sign in" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(root.getByRole("button", { name: "Copy for a person" })).toBeFocused();
});

test("a question with no date is shown with no date line, and only the not on the list panel warns", async ({ open }) => {
  const root = await open("session-ended");
  await expect(panel(root, "Sign in to get your answer")).not.toContainText("As of");
  await expect(root).not.toContainText("clears your question");
  await expect(await open("signed-out")).not.toContainText("clears your question");
});

test("not on the list names no company, and offers Use another account, then Copy for a person", async ({ open }) => {
  const root = await open("not-on-the-list");
  const found = panel(root, "This account isn't on the list");
  await expect(found).toContainText("Use an account that is, or pass your question to a person.");
  await expect(found).toContainText(RETURNS);
  await expect(found).not.toContainText("Halden");
  await expect(root.getByRole("link", { name: "Use another account" })).toHaveAttribute("href", "/api/auth/signout?callbackUrl=%2Fhalden-goods%2Fask");
  // The warning sits by the actions and is read with "Use another account", and with no other button.
  await expect(found).toContainText("Switching accounts clears your question.");
  await expect(root.getByRole("link", { name: "Use another account" })).toHaveAccessibleDescription("Switching accounts clears your question.");
  await expect(root.getByRole("button", { name: "Copy for a person" })).not.toHaveAccessibleDescription(/clears/);
  const buttons = await found.locator("a.cds--btn, button.cds--btn").allInnerTexts();
  expect(buttons.map((text) => text.trim())).toEqual(["Use another account", "Copy for a person"]);
});

test("Sign in keeps the question and its date in this tab, under its company, until the page is back", async ({ open, page }) => {
  const root = await open("session-ended-with-date");
  await root.getByRole("link", { name: "Sign in" }).click();
  await expect(root.getByRole("textbox", { name: "Your question" })).toHaveValue(RETURNS);
  await expect(root.getByLabel("Date")).toHaveValue("01/10/2026");
  await expect(root.getByRole("textbox", { name: "Your question" })).toBeFocused();
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
});

test("a day changed after signing in is the day the field keeps when Ask is pressed", async ({ open }) => {
  const root = await open("question-kept-through-sign-in");
  const date = root.getByLabel("Date");
  await expect(date).toHaveValue("01/10/2026");
  await date.fill("02/01/2026");
  await date.press("Tab");
  await root.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(root.getByRole("group", { name: /^Answer to/ })).toBeVisible();
  // The press makes the box read-only for a moment and builds the picker again: it must not go back to the kept day.
  await expect(date).toHaveValue("02/01/2026");
});

test("a day cleared after signing in stays cleared when Ask is pressed", async ({ open }) => {
  const root = await open("question-kept-through-sign-in");
  const date = root.getByLabel("Date");
  await expect(date).toHaveValue("01/10/2026");
  await date.fill("");
  await date.press("Tab");
  await root.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(root.getByRole("group", { name: /^Answer to/ })).toBeVisible();
  await expect(date).toHaveValue("");
});

test("a copy kept for another company is not shown, and is left where it is", async ({ page, openStory }) => {
  await page.addInitScript(() => sessionStorage.setItem("canon:ask:kept:brightwater-labs", JSON.stringify({ question: "Not yours", date: null })));
  await openStory("ask-live-page--idle");
  await expect(page.getByRole("textbox", { name: "Your question" })).toHaveValue("");
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toContain("canon:ask:kept:brightwater-labs");
});

test("an unreadable copy is dropped, and the box is empty with no error", async ({ page, openStory }) => {
  await page.addInitScript((key) => sessionStorage.setItem(key, "{not json"), KEY);
  await openStory("ask-live-page--idle");
  await expect(page.getByRole("textbox", { name: "Your question" })).toHaveValue("");
  await expect(page.locator("#storybook-root").getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).not.toContain(KEY);
});

test("a question kept in one tab is not in a tab the sign-in link opens", async ({ page, context, openStory }) => {
  await page.addInitScript((key) => sessionStorage.setItem(key, JSON.stringify({ question: "Kept here", date: null })), KEY);
  await openStory("ask-live-page--idle");
  // The page above took its copy. Put one back for the second tab to find, if tabs shared storage.
  await page.evaluate((key) => sessionStorage.setItem(key, JSON.stringify({ question: "Kept here", date: null })), KEY);
  const other = await context.newPage();
  await other.goto(page.url());
  await other.waitForSelector("textarea");
  await expect(other.getByRole("textbox", { name: "Your question" })).toHaveValue("");
});

test("every panel fits at 375px with no sideways scroll, with a 1,000 character question", async ({ page, open }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  for (const state of ["signed-out", "session-ended-longest-string", "not-on-the-list", "session-ended-with-date"]) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(375);
  }
});

test("nothing is asked for the person after they sign in", async ({ open, page }) => {
  // The story's play function fails unless the one request it made is the only one.
  await open("question-kept-through-sign-in");
  await page.waitForTimeout(500);
  await expect(page.getByRole("group", { name: /^(Answer to|Result)/ })).toHaveCount(0);
});
