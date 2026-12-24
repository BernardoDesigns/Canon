/** The sign-in pages (docs/specs/login-pages.md), on the built Storybook. Run with `npm run test:storybook`. */
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures.ts";

const story = (name: string) => `sign-in-pages--${name}`;
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const field = (page: Page) => page.getByRole("textbox", { name: "Email" });
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

test("the keyboard goes through the form, then the answer, which has no link", async ({ page, openStory }) => {
  await openStory(story("default"));
  const stops = [
    page.getByRole("link", { name: "Skip to main content" }),
    page.getByRole("link", { name: "Canon", exact: true }),
    page.getByRole("button", { name: /^Theme:/ }),
    field(page),
    page.getByRole("button", { name: "Email me a link" }),
    page.getByRole("button", { name: "Continue with GitHub" }),
    page.getByRole("complementary").getByRole("button"),
  ];
  for (const stop of stops) {
    await page.keyboard.press("Tab");
    await expect(stop).toBeFocused();
  }
});

test("the ways that work are the ones shown", async ({ page, openStory }) => {
  const or = page.getByText("or", { exact: true });
  await openStory(story("default"));
  await expect(or).toBeVisible();
  await openStory(story("email-only"));
  await expect(or).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue with GitHub" })).toHaveCount(0);
  await openStory(story("git-hub-only"));
  await expect(or).toHaveCount(0);
  await expect(field(page)).toHaveCount(0);
  await openStory(story("no-way"));
  await expect(page.getByRole("main")).toContainText("Signing in isn't set up on this copy of Canon.");
  await expect(page.getByRole("main").locator("form")).toHaveCount(0);
});

for (const [name, typed, fault] of [
  ["no-address", "", "Enter your email address"],
  ["bad-address", "casey@larkspur", "Enter an address like name@company.com"],
] as const) {
  test(`${name}: the field says what is wrong, keeps what was typed and has the focus`, async ({ page, openStory }) => {
    await openStory(story(name));
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue(typed);
    await expect(field(page)).toHaveAttribute("aria-invalid", "true");
    await expect(field(page)).toHaveAccessibleDescription(fault);
  });
}

test("sent with Enter from the field, the mistake is said out loud, and again the next time", async ({ page, openStory }) => {
  await openStory(story("default"));
  const said = page.locator("main form [role=status]");
  await field(page).focus();
  await expect(said).toHaveText("");
  await page.keyboard.press("Enter");
  await expect(said).toHaveText("Enter your email address");
  const words = await said.locator("span").elementHandle();
  await page.keyboard.press("Enter");
  await expect.poll(() => words!.evaluate((node) => node.isConnected)).toBe(false);
  await expect(said).toHaveText("Enter your email address");
});

test("a press on GitHub that can't be sent says so", async ({ page, openStory }) => {
  await openStory(story("git-hub-fails"));
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(title(page)).toHaveText("Signing in didn't work");
  await expect(title(page)).toBeFocused();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(title(page)).toHaveText("Sign in to Canon");
});

test("while the link is being sent a second press does nothing", async ({ page, openStory }) => {
  await openStory(story("sending"));
  const button = page.getByRole("button", { name: "Sending" });
  await expect(button).toHaveAttribute("aria-disabled", "true");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button).toBeFocused();
  await expect(field(page)).toHaveValue("casey@larkspur.example");
});

test("a link that wasn't sent is announced, and the address and the focus stay", async ({ page, openStory }) => {
  await openStory(story("sending-failed"));
  await expect(page.getByRole("alert").filter({ hasText: "The link wasn't sent" })).toContainText("Try again in a minute.");
  await expect(field(page)).toHaveValue("casey@larkspur.example");
  await expect(page.getByRole("button", { name: "Email me a link" })).toBeFocused();
});

test("the core task: the link is sent, the title has the focus, and the address comes back to be edited", async ({ page, openStory }) => {
  await openStory(story("check-your-email"));
  await expect(title(page)).toHaveText("Check your email");
  await expect(title(page)).toBeFocused();
  await expect(title(page)).toHaveAccessibleDescription("We sent a link to casey@larkspur.example. It works once, for the next 10 minutes.");
  expect(decodeURIComponent(page.url())).not.toContain("casey");
  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("casey@larkspur.example");
});

for (const [name, heading, line, action] of [
  ["not-on-the-list", "This account isn't on the list", "Sign in with an account that is, or ask the person who invited you to add this one.", "Use another account"],
  ["taken-off-the-list", "This account isn't on the list", "Sign in with an account that is, or ask the person who invited you to add this one.", "Use another account"],
  ["refused-address", "This account isn't on the list", "Sign in with an account that is, or ask the person who invited you to add this one.", "Use another account"],
  ["old-link", "This link doesn't work any more", "Links work once, for 10 minutes.", "Get a new link"],
  ["other-failure", "Signing in didn't work", "Try again. If it keeps happening, tell the person who invited you.", "Try again"],
] as const) {
  test(`${name}: says why, and its one action opens an empty form`, async ({ page, openStory }) => {
    await openStory(story(name));
    await expect(title(page)).toHaveText(heading);
    await expect(title(page)).toBeFocused();
    await expect(title(page)).toHaveAccessibleDescription(line);
    await page.getByRole("button", { name: action }).click();
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue("");
  });
}

test("a sign-out that fails says so", async ({ page, openStory }) => {
  await openStory(story("cant-leave"));
  await page.getByRole("button", { name: "Use another account" }).click();
  await expect(title(page)).toHaveText("Signing in didn't work");
  await expect(title(page)).toBeFocused();
});

for (const name of ["default", "longest-address", "sending-failed", "old-link"]) {
  test(`${name}: one column at 320px with no sideways scroll, the form first and no shelf`, async ({ page, openStory }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openStory(story(name));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect((await box(page, "aside")).y).toBeGreaterThan((await box(page, "main h1")).y);
    await expect(page.locator("aside [aria-hidden]").first()).toBeHidden();
  });
}
