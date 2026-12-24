/** The frame around every sign-in page, and signing out (docs/specs/login-pages.md), on the built Storybook. Run with `npm run test:storybook`. */
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures.ts";

const story = (name: string) => `sign-in-sign-out--${name}`;
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

test("a header with only the name and the theme, and an answer with no link", async ({ page, openStory }) => {
  await openStory(story("default"));
  const answer = page.getByRole("complementary", { name: "An answer from Canon" });
  await expect(answer.getByRole("link")).toHaveCount(0);
  await expect(answer).toContainText("Halden Goods, a made-up company");
  await expect(answer).toContainText("As of December 23, 2026");
  await expect(answer).toContainText("Shipping and Delivery (web page), last updated April 10, 2026");
  await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
  await expect(page.getByRole("combobox")).toHaveCount(0);
});

test("signing out is one button", async ({ page, openStory }) => {
  await openStory(story("default"));
  await expect(title(page)).toHaveText("Sign out of Canon?");
  await expect(page.getByText("You can sign in with another account next.")).toBeVisible();
  await expect(page.locator("main form").getByRole("button")).toHaveText(["Sign out"]);
});

test("a sign-out that can't be sent says so, and can be tried again", async ({ page, openStory }) => {
  await openStory(story("fails"));
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(title(page)).toHaveText("Signing in didn't work");
  await expect(title(page)).toBeFocused();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

for (const [width, height] of [[1056, 600], [1056, 900], [1440, 820], [2560, 1300]] as const) {
  test(`at ${width} by ${height} the two halves stand side by side, and no book is behind the question or the answer`, async ({ page, openStory }) => {
    await page.setViewportSize({ width, height });
    await openStory(story("default"));
    const answer = await box(page, "aside");
    expect(answer.x).toBe(width / 2);
    expect(answer.width).toBe(width / 2);
    const shelf = page.locator("aside [aria-hidden]").first();
    await expect(shelf).toHaveCSS("pointer-events", "none");
    const [books, words] = [(await shelf.boundingBox())!, (await page.getByText("Contact Customer Care within 10 days of the delivery date. An").boundingBox())!];
    expect(books.y).toBeGreaterThanOrEqual(words.y + words.height);
    expect(Math.round(books.y + books.height)).toBe(Math.round(answer.y + answer.height));
  });
}

test("one column at 320px with no sideways scroll, the form's side first and no shelf", async ({ page, openStory }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openStory(story("default"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await box(page, "aside")).y).toBeGreaterThan((await box(page, "main h1")).y);
  await expect(page.locator("aside [aria-hidden]").first()).toBeHidden();
});
