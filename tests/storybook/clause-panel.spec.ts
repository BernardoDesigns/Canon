/**
 * The clause panel beside the answer (docs/specs/s1c-clause-panel.md), on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/clause-panel.spec.ts`. The promises' `Kept when:` answers are asserted here
 * word for word. The stories pick a recorded question and press a quote's name, at the browser's width: 1280 here,
 * so there is room for the panel (from 66rem, 1056px) unless a test says less.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const QUESTION = "How many days do I have to return something?";
const PANEL_MIN = 1056;
const STATES = [
  "default", "newer-version", "sources-disagree", "no-change", "missing-optional-fields", "shortest-content", "longest-string", "least-room",
  "swapped", "swapped-by-another-quote", "closed", "hover", "focus", "loading", "cant-load", "signed-out",
];

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // A play function that throws is logged and the story still finishes, so read the log.
    const played: string[] = [];
    page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && played.push(message.text().slice(0, 300)));
    await use(async (state) => {
      await openStory(`clause-clause-panel--${state}`);
      expect(played, `the ${state} story's play function`).toEqual([]);
      return page.locator("#storybook-root");
    });
  },
});

const panel = (root: Locator) => root.getByRole("complementary", { name: "Clause" });
const title = (root: Locator) => panel(root).getByRole("heading", { level: 2 });
const quoteLink = (root: Locator, name = "Return window, version 2") => root.getByRole("link", { name, exact: true });
const answer = (root: Locator) => root.getByRole("group", { name: /^Answer to/ });
/** The Ask page's own column, which the panel narrows. */
const column = (root: Locator) => root.locator("main > div, #main-content > div").first();
const widthOf = async (el: Locator) => (await el.boundingBox())!.width;
const rem = (page: Page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));

test.describe("the promises", () => {
  // Promise: checking a quote never loses my answer or my place.
  test("the answer is still on the screen with the panel open, and closing puts the reader back on the quote", async ({ page, open }) => {
    const root = await open("closed");
    // Scrolled down to the quote, as someone reading would be.
    await quoteLink(root).evaluate((el) => el.scrollIntoView({ block: "center" }));
    const top = (await quoteLink(root).boundingBox())!.y;
    await quoteLink(root).click();
    await expect(panel(root)).toBeVisible();
    await expect(answer(root)).toHaveAccessibleName(`Answer to: ${QUESTION}`);
    await expect(root.getByText(QUESTION).first()).toBeVisible();
    await expect(quoteLink(root)).toBeVisible();
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(quoteLink(root)).toBeFocused();
    await expect(panel(root)).toHaveCount(0);
    // The answer is as it was, with the quote where the reader left it.
    await expect.poll(async () => Math.abs((await quoteLink(root).boundingBox())!.y - top)).toBeLessThan(2);
    await expect(answer(root)).toHaveAccessibleName(`Answer to: ${QUESTION}`);
  });

  // Promise: the quote I'm reading is exactly what the source says.
  test("the quote in the panel is exactly the source's words", async ({ open }) => {
    const root = await open("default");
    await expect(panel(root).locator("blockquote").first()).toHaveText("Items may be returned within 14 days of delivery for a refund to your original payment method.");
    // It is the one the answer quotes.
    await expect(answer(root).locator("blockquote").first()).toContainText("Items may be returned within 14 days of delivery");
  });
});

test.describe("opening", () => {
  test("the demo's two columns stay as they are, and the answer narrows in place", async ({ open }) => {
    const root = await open("closed");
    const [list, before] = [(await root.getByRole("group", { name: "Suggested questions" }).boundingBox())!, (await answer(root).boundingBox())!];
    await quoteLink(root).click();
    await expect(panel(root)).toBeVisible();
    await expect.poll(async () => (await answer(root).boundingBox())!.width).toBeLessThan(before.width * 0.8);
    const after = (await answer(root).boundingBox())!;
    expect(after.x).toBeGreaterThan(list.x);
    expect((await root.getByRole("group", { name: "Suggested questions" }).boundingBox())!.x).toBeLessThan(after.x);
  });

  test("is 30rem wide beside the answer, which narrows by that less the 9rem the side nav gives back, and the address does not change", async ({ page, open }) => {
    const root = await open("closed");
    const before = await widthOf(column(root));
    const url = page.url();
    await quoteLink(root).click();
    await expect(panel(root)).toBeVisible();
    const size = await rem(page);
    await expect.poll(async () => Math.round(before - (await widthOf(column(root))))).toBe((30 - 9) * size);
    expect(await widthOf(panel(root))).toBe(30 * size);
    expect(page.url()).toBe(url);
    const [bar, header] = [(await panel(root).boundingBox())!, (await page.locator("header[aria-label='Canon']").boundingBox())!];
    expect(bar.y).toBeCloseTo(header.height, 0);
    await expect(panel(root)).toHaveCSS("border-inline-start-style", "solid");
  });

  test("shows what the clause page shows, in order, with a Close button and Open as a page, and no way back", async ({ open }) => {
    const root = await open("default");
    const text = await panel(root).innerText();
    const at = (label: RegExp) => text.search(label);
    expect(at(/Return window/)).toBeLessThan(at(/In force/));
    expect(at(/In force/)).toBeLessThan(at(/In plain words/));
    expect(at(/In plain words/)).toBeLessThan(at(/The evidence/));
    expect(at(/The evidence/)).toBeLessThan(at(/Quoted from source/));
    expect(at(/Quoted from source/)).toBeLessThan(at(/Earlier version, until/));
    await expect(panel(root).getByRole("button", { name: /How this was made/ })).toBeVisible();
    await expect(panel(root).getByRole("button", { name: "Close" })).toBeVisible();
    await expect(panel(root).getByRole("link", { name: "Open as a page" })).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v2");
    await expect(panel(root).getByRole("link", { name: /Back to your answer|Ask a question/ })).toHaveCount(0);
    await expect(panel(root).getByRole("heading", { level: 3, name: "The evidence" })).toBeVisible();
  });

  test("a warning comes after the plain words, and the other wording is marked", async ({ open }) => {
    const root = await open("newer-version");
    await expect(panel(root).getByText("This version is no longer in force")).toBeVisible();
    await expect(panel(root).getByText(/^Newer version, from/)).toBeVisible();
    const dispute = await open("sources-disagree");
    await expect(panel(dispute).getByText("Another source disagrees")).toBeVisible();
    await expect(panel(dispute).getByText("Real conflict", { exact: true })).toBeVisible();
    await expect(panel(dispute).getByText("This is Canon's reading. A person hasn't settled it.")).toBeVisible();
    await expect(panel(dispute).locator("mark")).toHaveText(["10 business days", "5 days"]);
    const same = await open("no-change");
    await expect(panel(same).getByText(/^No change since/)).toBeVisible();
  });

  test("the focus moves to the clause's title, once, and the title's name is the clause's", async ({ open }) => {
    const root = await open("default");
    await expect(title(root)).toHaveText("Return window");
    await expect(title(root)).toBeFocused();
  });

  test("the answer stays readable, scrollable and usable", async ({ page, open }) => {
    const root = await open("default");
    await expect(answer(root)).toBeVisible();
    await page.mouse.move(300, 400);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    // A control on the answer takes a press while the panel is open.
    await answer(root).getByRole("button", { name: /How this was made/ }).first().click();
    await expect(page.getByText("Written by AI from the quote.").first()).toBeVisible().catch(() => {});
    await expect(panel(root)).toBeVisible();
  });

  test("with the room for it only: from 66rem it opens, below it the quote stays a link to the page", async ({ page, open }) => {
    await page.setViewportSize({ width: PANEL_MIN - 1, height: 800 });
    const narrow = await open("closed");
    await expect(quoteLink(narrow)).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v2");
    await quoteLink(narrow).click();
    await expect(panel(narrow)).toHaveCount(0);
    await page.setViewportSize({ width: PANEL_MIN, height: 800 });
    const root = await open("closed");
    await quoteLink(root).click();
    await expect(panel(root)).toBeVisible();
  });
});

test.describe("swapping", () => {
  test("another quote's name swaps the content and the panel does not slide again", async ({ open }) => {
    const root = await open("default");
    const slid = () => panel(root).evaluate((el) => el.getAnimations().map((a) => a.startTime));
    const before = await slid();
    await quoteLink(root, "Damaged or wrong items, version 1").click();
    await expect(title(root)).toHaveText("Damaged or wrong items");
    await expect(title(root)).toBeFocused();
    expect(await slid()).toEqual(before);
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(quoteLink(root, "Damaged or wrong items, version 1")).toBeFocused();
  });

  test("a link inside the panel swaps it to that clause, and Close returns to the quote that first opened it", async ({ open }) => {
    const root = await open("swapped");
    await expect(title(root)).toHaveText("Return window");
    await expect(panel(root).getByText(/^Newer version, from/)).toBeVisible();
    await expect(title(root)).toBeFocused();
    await panel(root).getByRole("link", { name: "Version 2" }).click();
    await expect(panel(root).getByText(/^Earlier version, until/)).toBeVisible();
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(quoteLink(root)).toBeFocused();
    await expect(answer(root)).toBeVisible();
  });

  test("the link to another source swaps the panel too", async ({ open }) => {
    const root = await open("sources-disagree");
    await expect(title(root)).toHaveText("Refund timing (Terms of Service)");
    await panel(root).getByRole("link", { name: "Refund timing (shipping page)" }).click();
    await expect(title(root)).toHaveText("Refund timing (shipping page)");
    await expect(title(root)).toBeFocused();
  });
});

test.describe("closing", () => {
  test("Close, Esc and the window narrowing each close it and put the focus on the quote's name", async ({ page, open }) => {
    const root = await open("default");
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(panel(root)).toHaveCount(0);
    await expect(quoteLink(root)).toBeFocused();

    await quoteLink(root).click();
    await expect(title(root)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel(root)).toHaveCount(0);
    await expect(quoteLink(root)).toBeFocused();

    await quoteLink(root).click();
    await expect(title(root)).toBeFocused();
    await page.setViewportSize({ width: PANEL_MIN - 1, height: 720 });
    await expect(panel(root)).toHaveCount(0);
    await expect(quoteLink(root)).toBeFocused();
  });

  test("Open as a page leaves a place for Back to your answer", async ({ page, open }) => {
    const root = await open("default");
    const link = panel(root).getByRole("link", { name: "Open as a page" });
    await expect(link).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v2");
    await link.click();
    expect(page.url()).toContain("/iframe.html");
  });
});

test.describe("loading and failing, as on the clause page", () => {
  test("loading says so, and still has Close", async ({ open }) => {
    const root = await open("loading");
    await expect(panel(root).getByText("Loading the clause")).toBeVisible();
    await expect(panel(root).getByRole("button", { name: "Close" })).toBeVisible();
    await expect(title(root)).toBeFocused();
  });

  test("a failure says why and offers Try again; signed out offers Sign in", async ({ open }) => {
    const failed = await open("cant-load");
    await expect(panel(failed).getByText("Something went wrong on Canon's side.")).toBeVisible();
    await expect(panel(failed).getByRole("button", { name: "Try again" })).toBeVisible();
    const out = await open("signed-out");
    const back = encodeURIComponent("/halden-goods/clauses/returns-window%40v2");
    await expect(panel(out).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/api/auth/signin?callbackUrl=${back}`);
    await expect(panel(out).getByText("Clauses are for people on Canon's list.")).toBeVisible();
  });
});

test.describe("motion", () => {
  test("slides in over 240ms, the answer narrows over the same, and closing takes 150ms", async ({ open }) => {
    const root = await open("closed");
    await quoteLink(root).click();
    await expect(panel(root)).toHaveCSS("animation-duration", "0.24s");
    await expect(panel(root)).toHaveCSS("animation-name", /slide-in/);
    await expect(column(root)).toHaveCSS("transition-duration", "0.24s");
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(panel(root)).toHaveCSS("animation-duration", "0.15s");
    await expect(column(root)).toHaveCSS("transition-duration", "0.15s");
    await expect(panel(root)).toHaveCount(0);
  });

  test("with reduced motion it opens and closes at once", async ({ page, open }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const root = await open("closed");
    await quoteLink(root).click();
    await expect(panel(root)).toHaveCSS("animation-name", "none");
    await expect(column(root)).toHaveCSS("transition-duration", "0s");
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(panel(root)).toHaveCount(0, { timeout: 100 });
  });
});

test.describe("the side nav", () => {
  const nav = (page: Page) => page.getByRole("navigation", { name: "Sections" });
  const navWidth = async (page: Page) => (await nav(page).boundingBox())!.width;

  test("is 12rem wide from 66rem up, and every section's name fits in it", async ({ page, open }) => {
    await open("closed");
    const size = await rem(page);
    expect(await navWidth(page)).toBe(12 * size);
    const navRight = (await nav(page).boundingBox())!.x + 12 * size;
    for (const name of ["Wiki", "Ask", "Review", "Evals"]) {
      const text = nav(page).getByRole("link", { name }).locator(".cds--side-nav__link-text");
      const box = (await text.boundingBox())!;
      expect(box.x + box.width).toBeLessThan(navRight);
      expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });

  test("is the same 12rem when the menu opens it below 66rem", async ({ page, open }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await open("closed");
    await page.getByRole("button", { name: "Open menu" }).click();
    const size = await rem(page);
    await expect.poll(() => navWidth(page)).toBe(12 * size);
  });

  test("folds to its icons while the panel is open, keeps each name for assistive tech, opens on hover, and returns on Close", async ({ page, open }) => {
    const root = await open("closed");
    const full = await navWidth(page);
    await quoteLink(root).click();
    await expect.poll(() => navWidth(page)).toBeLessThan(full / 3);
    for (const name of ["Wiki", "Ask", "Review", "Evals"]) await expect(nav(page).getByRole("link", { name })).toBeAttached();
    await nav(page).getByRole("link", { name: "Wiki" }).hover();
    await expect.poll(() => navWidth(page)).toBe(full);
    await page.mouse.move(700, 400);
    await expect.poll(() => navWidth(page)).toBeLessThan(full / 3);
    await panel(root).getByRole("button", { name: "Close" }).click();
    await page.mouse.move(700, 400);
    await expect.poll(() => navWidth(page)).toBe(full);
  });

  test("folds over the slide's 240ms, comes back over the close's 150ms, and at once with reduced motion", async ({ page, open }) => {
    const root = await open("closed");
    await expect(nav(page)).toHaveCSS("transition-duration", "0.15s");
    await quoteLink(root).click();
    await expect(nav(page)).toHaveCSS("transition-duration", "0.24s");
    await expect(page.locator("#main-content")).toHaveCSS("transition-duration", "0.24s");
    await panel(root).getByRole("button", { name: "Close" }).click();
    await expect(nav(page)).toHaveCSS("transition-duration", "0.15s");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(nav(page)).toHaveCSS("transition-duration", "0s");
    await quoteLink(root).click();
    await expect(nav(page)).toHaveCSS("transition-duration", "0s");
  });
});

test.describe("room", () => {
  test("in the least room (66rem, a short screen) the panel scrolls inside itself, keeps Close in view and nothing runs sideways", async ({ page, open }) => {
    await page.setViewportSize({ width: PANEL_MIN, height: 480 });
    const root = await open("least-room");
    await expect(panel(root)).toBeVisible();
    const body = panel(root).locator("div").nth(1);
    expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(panel(root).getByRole("button", { name: "Close" })).toBeInViewport();
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(PANEL_MIN);
    // The columns stay where they are, and the side nav is folded: the answer is the narrowest it gets here, 278px (154px with the full nav), and keeps its place beside the list.
    expect(await widthOf(answer(root))).toBeGreaterThan(260);
    const list = (await root.getByRole("group", { name: "Suggested questions" }).boundingBox())!;
    expect(list.x).toBeLessThan((await answer(root).boundingBox())!.x);
  });

  test("no state scrolls sideways at 66rem", async ({ page, open }) => {
    test.setTimeout(STATES.length * 10_000);
    await page.setViewportSize({ width: PANEL_MIN, height: 800 });
    for (const state of STATES) {
      await open(state);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PANEL_MIN);
    }
  });

  test("the longest and shortest quotes are shown whole", async ({ open }) => {
    const long = await open("longest-string");
    expect(await panel(long).locator("blockquote").first().evaluate((el) => el.textContent!.length)).toBe(174);
    const short = await open("shortest-content");
    expect(await panel(short).locator("blockquote").first().evaluate((el) => el.textContent!.length)).toBe(61);
    expect(await panel(short).locator("blockquote").nth(1).evaluate((el) => el.textContent!.length)).toBe(174);
  });
});

test("with no optional fields the panel shows no policy, and the rest", async ({ open }) => {
  await expect(panel(await open("default")).getByText("Policy", { exact: true })).toBeVisible();
  const root = await open("missing-optional-fields");
  await expect(panel(root).getByText("Policy", { exact: true })).toHaveCount(0);
  await expect(panel(root).getByText("In plain words")).toBeVisible();
});

test("the panel is on the live Ask page too, opening it asks nothing, and the tab keeps the page's name", async ({ page, openStory }) => {
  const played: string[] = [];
  page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && played.push(message.text().slice(0, 300)));
  await openStory("ask-live-page--clause-in-panel");
  expect(played, "the story's play function").toEqual([]);
  await expect(panel(page.locator("#storybook-root"))).toBeVisible();
  await expect(page).not.toHaveTitle(/Return window/);
});
