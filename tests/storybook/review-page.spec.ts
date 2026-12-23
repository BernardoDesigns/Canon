/**
 * The Review page (docs/specs/s5-review-list.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/review-page.spec.ts`. The promise's `Kept when:` answer is asserted here
 * word for word. The stories' own links stand in for the router.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };
const STATES = [
  "default", "one-item", "sources-disagree", "not-covered", "missing-document", "hidden-instructions", "many-items", "selected", "longest-string",
  "least-room", "unknown-question", "quotes-loading", "quotes-failed", "loading", "empty", "cant-load", "signed-out",
  "already-settled", "settled-in-the-list", "all-settled", "read-only-demo",
];
const REFUND = "How long does a refund take, 10 business days or 5 days?";

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`review-review-page--${state}`);
      return page.locator("#storybook-root main");
    });
  },
});

const cards = (root: Locator) => root.locator("a[href*='?reason=']");
const rows = (root: Locator) => root.locator("ol a[href*='?question=']");
const number = (root: Locator) => root.locator("[data-number]");
const title = (root: Locator) => root.getByRole("heading", { level: 1 });
const said = (page: Page, words: string) => expect(page.getByRole("status").filter({ hasText: words })).toBeAttached();

for (const [name, size] of [["a desktop", DESKTOP], ["a phone", PHONE]] as const) {
  test(`on ${name} the number leads every step, and stands still between the last two`, async ({ page, open }) => {
    await page.setViewportSize(size);
    const root = await open("many-items");
    await expect(cards(root)).toHaveCount(4);
    await expect(cards(root).locator("span:first-child")).toHaveText(["4", "2", "1", "5"]);
    const card = cards(root).filter({ hasText: "Sources disagree" });
    await expect(card).toContainText("Two documents say different things.");
    await card.click();
    await expect(title(root)).toHaveText("Sources disagree, 4 open questions");
    await expect(number(root)).toHaveText("4");
    await expect(rows(root)).toHaveCount(4);
    await expect(rows(root).locator("span:first-child").filter({ hasText: /^\d$/ })).toHaveText(["1", "2", "3", "4"]);
    for (const row of await rows(root).all()) await expect(row).toContainText(/Opened November \d+, 2026\s*No owner/);
    const before = (await number(root).boundingBox())!;
    await rows(root).nth(2).click();
    await expect(number(root)).toHaveText("3 of 4");
    await expect(title(root)).toHaveText("Do sale items get 14 days or 30 days to be returned?, question 3 of 4");
    const after = (await number(root).boundingBox())!;
    expect([after.x, after.y]).toEqual([before.x, before.y]);
  });
}

test("a disagreement shows both quotes and Canon's reading, and never says which is right", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("sources-disagree");
  await expect(root.locator("blockquote")).toHaveCount(2);
  await expect(root.locator("blockquote").first()).toContainText("within 10 business days");
  await expect(root.locator("blockquote").last()).toContainText("within 5 days");
  await expect(root.locator("mark").filter({ hasText: "10 business days" })).toBeVisible();
  await expect(root.getByText("Real conflict. Both sources are current, and they can't both be right.")).toBeVisible();
  const tops = () => root.locator("figure").evaluateAll((all) => all.map((f) => f.getBoundingClientRect().top));
  const [a, b] = await tops();
  expect(a).toBe(b);
  await page.setViewportSize(PHONE);
  const [c, d] = await tops();
  expect(d).toBeGreaterThan(c!);
  await expect(root.getByRole("radio", { checked: true })).toHaveCount(0);
});

test("the other three kinds name their documents by title, or say none covers it", async ({ open }) => {
  const gap = await open("not-covered");
  await expect(gap.getByText("No document covers this")).toBeVisible();
  const missing = await open("missing-document");
  await expect(missing.getByRole("listitem")).toHaveText(["Employee Handbook v3.2"]);
  const planted = await open("hidden-instructions");
  await expect(title(planted)).toContainText("Can the hidden instruction in the product FAQ be removed?");
  await expect(planted.getByRole("listitem")).toHaveCount(1);
  await expect(planted.getByText("raw/")).toHaveCount(0);
});

test("by keyboard, the focus goes to each step's title and back to what was pressed", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await cards(root).first().press("Enter");
  await expect(title(root)).toBeFocused();
  await rows(root).first().press("Enter");
  await expect(title(root)).toContainText(REFUND);
  await expect(title(root)).toBeFocused();
  await root.getByRole("link", { name: "Back to Sources disagree" }).press("Enter");
  await expect(rows(root).first()).toBeFocused();
  await root.getByRole("link", { name: "Back to all reasons" }).press("Enter");
  await expect(cards(root).first()).toBeFocused();
});

test("every step has its own address, and one that isn't there opens the first step", async ({ open }) => {
  const root = await open("default");
  await expect(cards(root).first()).toHaveAttribute("href", "/halden-goods/review?reason=conflict");
  await cards(root).first().click();
  await expect(rows(root).first()).toHaveAttribute("href", "/halden-goods/review?question=refund-timing");
  const unknown = await open("unknown-question");
  await expect(cards(unknown)).toHaveCount(2);
});

test("a clause opened from a quote has a way back to the question", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("sources-disagree");
  await root.getByRole("link", { name: "Refund timing (shipping page)" }).click();
  await root.getByRole("link", { name: "Back to the question" }).click();
  await expect(title(root)).toContainText(REFUND);
});

test("loading, a failure with Try again, a sign-in and a company with nothing open", async ({ page, open }) => {
  const loading = await open("loading");
  await expect(loading.locator("[data-loading]")).toBeAttached();
  await said(page, "Loading the open questions");

  const failed = await open("cant-load");
  await expect(failed.getByText("The open questions didn't load", { exact: true })).toBeVisible();
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(cards(failed)).toHaveCount(2);
  await expect(title(failed)).toBeFocused();

  const out = await open("signed-out");
  await expect(out.getByText("Review is for people on Canon's list. You'll come back to it.")).toBeVisible();
  await expect(out.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /callbackUrl=%2Fhalden-goods%2Freview%3Fquestion%3Drefund-timing$/);

  const empty = await open("empty");
  await expect(empty.getByText("Nothing is open for Halden Goods.")).toBeVisible();
});

test("when only the quotes fail, the question stays and they can be tried again", async ({ page, open }) => {
  const waiting = await open("quotes-loading");
  await expect(title(waiting)).toContainText(REFUND);
  await said(page, "Loading the quotes");
  const root = await open("quotes-failed");
  await expect(title(root)).toContainText(REFUND);
  await expect(root.getByRole("listitem")).toHaveText(["Terms of Service", "Shipping and Delivery (web page)"]);
  await root.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(root.locator("blockquote")).toHaveCount(2);
  await expect(title(root)).toBeFocused();
});

test("no state scrolls sideways, down to 320px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(320);
  }
});
