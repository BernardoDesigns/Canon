/**
 * The phone's menu (components/shell/AppShell.tsx), on the built Storybook. Run with `npm run test:storybook`.
 * Storybook has no other page to go to, so these cover the menu and the focus, not the page that opens.
 */
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };

/** Storybook has no router, so a link would load a page that isn't there. The app has handled the press by then. */
const stay = (page: Page) => page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault()));

for (const how of ["tap", "Enter"] as const) {
  test(`on a phone, picking a section by ${how} closes the menu and moves the focus to the page`, async ({ page, openStory }) => {
    await page.setViewportSize(PHONE);
    await openStory("shell-app-shell--halden-ask");
    await stay(page);
    await page.getByRole("button", { name: "Open menu" }).click();
    const wiki = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Wiki" });
    if (how === "tap") await wiki.click();
    else await wiki.press("Enter");
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#main-content")).toBeFocused();
    // It stays closed: the focus leaving the menu must not open it again.
    await page.waitForTimeout(300);
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });
}

test("on a desktop, picking a section leaves the focus on its link", async ({ page, openStory }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStory("shell-app-shell--halden-ask");
  await stay(page);
  const wiki = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Wiki" });
  await wiki.press("Enter");
  await expect(wiki).toBeFocused();
});

test("the theme menu opens at its button, by keyboard, and Escape or a choice gives the focus back", async ({ page, openStory }) => {
  await page.setViewportSize(PHONE);
  await openStory("shell-app-shell--halden-ask");
  const button = page.getByRole("button", { name: /^Theme:/ });
  const menu = page.getByRole("menu", { name: "Theme" });
  await button.press("Enter");
  await expect(menu).toBeVisible();
  const [b, m] = [(await button.boundingBox())!, (await menu.boundingBox())!];
  expect(m.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
  expect(m.x + m.width).toBeLessThanOrEqual(PHONE.width);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();
  await button.press("Enter");
  await page.getByRole("menuitemradio", { name: "Dark" }).press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-carbon-theme", "g100");
  await expect(button).toBeFocused();
});
