/**
 * The Evals page (docs/specs/s7-eval-score.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/evals-page.spec.ts`. The stories' own links stand in for the router.
 */
import { expect, type Locator } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };
const STATES = [
  "default", "other-company", "went-up", "went-down", "below-zero", "first-run-only", "new-questions", "older-run", "unknown-run", "other-companys-documents",
  "every-question", "older-runs-questions", "questions-loading", "questions-failed", "loading", "empty", "cant-load", "signed-out",
];
const RUG = "Can I swap my rug for a different size?";

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`evals-evals-page--${state}`);
      return page.locator("#storybook-root main");
    });
  },
});

const title = (root: Locator) => root.getByRole("heading", { level: 1 });
const score = (root: Locator) => root.locator("[data-score]");
const runs = (root: Locator) => root.getByRole("listitem").getByRole("link");

for (const [name, size] of [["a desktop", DESKTOP], ["a phone", PHONE]] as const) {
  test(`on ${name} the core task: is it better or worse, and which question is still wrong`, async ({ page, open }) => {
    await page.setViewportSize(size);
    const root = await open("default");
    await expect(score(root)).toHaveText("Score 96");
    await expect(root.getByText("Up 8 points since the run before.")).toBeInViewport();
    await expect(root.locator("dl")).toHaveText("Answered right96%Minus missed handoffs0%");
    await expect(root.getByText("No answer used another company's documents.")).toBeVisible();
    await root.getByRole("link", { name: "See every question" }).click();
    await expect(root.getByRole("listitem")).toHaveCount(48);
    await expect(root.getByRole("listitem").first()).toContainText(RUG);
    await expect(root.getByRole("listitem").first()).toContainText("Handed off to a person. It should have answered.");
    await expect(root.getByRole("listitem").first()).toBeInViewport();
  });
}

test("every run is listed oldest first, and an older one opens its own score and questions", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await expect(runs(root)).toHaveCount(8);
  await expect(runs(root).first()).toContainText("Nov 22, 9:28 PM");
  await expect(runs(root).last()).toHaveAttribute("aria-current", "true");
  await expect(runs(root).nth(5)).toContainText("20 new questions from here");
  const bars = await root.locator("[style*='--score']").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().width));
  expect(bars[0]!).toBeLessThan(bars[7]!);
  await runs(root).first().click();
  await expect(score(root)).toHaveText("Score 78");
  await expect(root.getByText("First run, so there's nothing to compare yet.")).toBeVisible();
  await expect(runs(root).first()).toHaveAttribute("aria-current", "true");
  await root.getByRole("link", { name: "See every question" }).click();
  await expect(root.getByText(/^5 of 26 went wrong/)).toBeVisible();
  await expect(root.getByRole("listitem")).toHaveCount(26);
  await root.getByRole("link", { name: "Back to the score" }).click();
  await expect(score(root)).toHaveText("Score 78");
  await root.getByRole("link", { name: "Back to the latest run" }).click();
  await expect(score(root)).toHaveText("Score 96");
});

test("new questions are counted, and don't count in the comparison", async ({ open }) => {
  const root = await open("new-questions");
  await expect(root.getByText("Same as the run before.")).toBeVisible();
  await expect(root.getByText("20 new questions in this run. They don't count in that comparison.")).toBeVisible();
});

test("a lower score has an icon and words, and a higher one says so", async ({ open }) => {
  const down = await open("went-down");
  const words = down.getByText("Down 10 points since the run before.");
  await expect(words).toBeVisible();
  await expect(down.locator(".cds--icon-indicator svg")).toHaveCount(1);
  const up = await open("went-up");
  await expect(up.getByText("Up 13 points since the run before.")).toBeVisible();
  await expect(up.locator(".cds--icon-indicator")).toHaveCount(0);
  const below = await open("below-zero");
  await expect(score(below)).toHaveText("Score -12");
});

test("another company's documents are said above the score", async ({ open }) => {
  const root = await open("other-companys-documents");
  const notice = root.getByText("Another company's documents were used");
  await expect(notice).toBeVisible();
  expect((await notice.boundingBox())!.y).toBeLessThan((await score(root).boundingBox())!.y);
  await expect(root.getByText("No answer used another company's documents.")).toHaveCount(0);
});

test("a question asked about another day says which", async ({ open }) => {
  const root = await open("every-question");
  await expect(root.getByText("As of January 10, 2026")).toHaveCount(1);
  await expect(root.getByText(/^As of /)).toHaveCount(3);
});

test("by keyboard, each view starts at its title", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await root.getByRole("link", { name: "See every question" }).press("Enter");
  await expect(title(root)).toHaveText("Every question");
  await expect(title(root)).toBeFocused();
  await root.getByRole("link", { name: "Back to the score" }).press("Enter");
  await expect(title(root)).toHaveText("Evals");
  await expect(title(root)).toBeFocused();
  await runs(root).first().press("Enter");
  await expect(title(root)).toBeFocused();
});

test("every view has its own address, and an unknown run opens the latest", async ({ open }) => {
  const root = await open("default");
  await expect(runs(root).first()).toHaveAttribute("href", /^\/halden-goods\/evals\?run=2026-11-22T21-28-45-565Z-anthropic$/);
  await expect(runs(root).last()).toHaveAttribute("href", "/halden-goods/evals");
  await expect(root.getByRole("link", { name: "See every question" })).toHaveAttribute("href", "/halden-goods/evals?show=questions");
  const unknown = await open("unknown-run");
  await expect(score(unknown)).toHaveText("Score 96");
});

test("loading, a failure with Try again, a sign-in and a company with no live run", async ({ page, open }) => {
  const loading = await open("loading");
  await expect(loading.locator("[data-loading]")).toBeAttached();
  await expect(page.getByRole("status").filter({ hasText: "Loading the eval runs" })).toBeAttached();

  const failed = await open("cant-load");
  await expect(failed.getByText("The eval runs didn't load", { exact: true })).toBeVisible();
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(score(failed)).toHaveText("Score 96");
  await expect(title(failed)).toBeFocused();

  const questions = await open("questions-failed");
  await expect(questions.getByText("The questions didn't load", { exact: true })).toBeVisible();
  await questions.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(questions.getByRole("listitem")).toHaveCount(48);
  await expect(title(questions)).toBeFocused();

  const out = await open("signed-out");
  await expect(out.getByText("The Evals page is for people on Canon's list. You'll come back to it.")).toBeVisible();
  await expect(out.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /callbackUrl=%2Fhalden-goods%2Fevals%3Fshow%3Dquestions$/);

  const empty = await open("empty");
  await expect(empty.getByText("No live eval run yet for Halden Goods.")).toBeVisible();
});

test("no state scrolls sideways, down to 320px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(320);
  }
});
