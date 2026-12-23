/**
 * Settling a question (docs/specs/s6a-decide.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/decide.spec.ts`. The promise's `Kept when:` answer is asserted here word for word.
 */
import { expect, type Locator } from "@playwright/test";
import { MAX_OVERRIDE_CHARS } from "../../lib/kb/validate.ts";
import { test as base } from "./fixtures.ts";

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`review-review-page--${state}`);
      return page.locator("#storybook-root main");
    });
  },
});

const pick = (root: Locator, label: string) => root.getByText(label, { exact: true }).click();
const save = (root: Locator) => root.getByRole("button", { name: "Save the decision" });
const settled = (root: Locator) => root.getByRole("heading", { name: "Settled" });

test("nothing is picked for the person, and each document can be the right one", async ({ open }) => {
  const root = await open("settle");
  await expect(root.getByText("What settles it?")).toBeVisible();
  await expect(root.getByRole("radio")).toHaveCount(4);
  await expect(root.getByRole("radio", { checked: true })).toHaveCount(0);
  await pick(root, "Terms of Service is right");
  await root.getByLabel("Why (optional)").fill("It is what customers agree to.");
  await save(root).press("Enter");
  await expect(settled(root)).toBeFocused();
  await expect(root.getByText("Terms of Service is right", { exact: true })).toBeVisible();
  await expect(root.getByText("It is what customers agree to.")).toBeVisible();
  await expect(root.getByText("December 23, 2026")).toBeVisible();
});

test("a save with something missing says what, at the field, with the focus there", async ({ open }) => {
  const root = await open("settle-gap");
  await expect(root.getByRole("radio")).toHaveCount(2);
  await save(root).click();
  await expect(root.getByText("Pick what settles it.")).toBeVisible();
  await expect(root.getByRole("radio").first()).toBeFocused();
  await pick(root, "Close it without an answer");
  await save(root).click();
  await expect(root.getByText("Say why it can be closed.")).toBeVisible();
  await expect(root.getByLabel("Why it can be closed")).toBeFocused();
  await pick(root, "I'll write the answer");
  await save(root).click();
  await expect(root.getByText("Write the answer.", { exact: true })).toBeVisible();
  await expect(root.getByRole("textbox", { name: "The answer" })).toBeFocused();
  await expect(settled(root)).toHaveCount(0);
});

test("while it saves, the button keeps the focus and says so", async ({ open }) => {
  const root = await open("settle-saving");
  await pick(root, "Terms of Service is right");
  await save(root).press("Enter");
  const saving = root.getByRole("button", { name: "Saving" });
  await expect(saving).toBeFocused();
  await expect(saving).toHaveAttribute("aria-disabled", "true");
});

test("a failed or refused save says why and keeps what was typed", async ({ open }) => {
  for (const [story, why] of [["settle-fails", "Something went wrong on Canon's side."], ["settle-refused", "Only the knowledge base owner can record review decisions."]] as const) {
    const root = await open(story);
    await pick(root, "I'll write the answer");
    await root.getByRole("textbox", { name: "The answer" }).fill("Refunds take 10 business days.");
    await save(root).click();
    await expect(root.getByRole("alert").filter({ hasText: "Your decision wasn't saved" })).toContainText(why);
    await expect(root.getByRole("textbox", { name: "The answer" })).toHaveValue("Refunds take 10 business days.");
    await save(root).click();
    await expect(settled(root)).toBeFocused();
    await expect(root.getByText("Refunds take 10 business days.")).toBeVisible();
  }
});

test("a decision can be opened again, and kept as it was", async ({ open }) => {
  const root = await open("already-settled");
  await root.getByRole("button", { name: "Change the decision" }).press("Enter");
  await expect(root.getByRole("heading", { name: "Settle it" })).toBeFocused();
  await expect(root.getByRole("radio", { name: "Terms of Service is right" })).toBeChecked();
  await pick(root, "Close it without an answer");
  await root.getByRole("button", { name: "Keep the decision" }).press("Enter");
  await expect(settled(root)).toBeFocused();
  await expect(root.getByText("Terms of Service is right", { exact: true })).toBeVisible();
});

test("nothing scrolls sideways at 320px, with the longest answer", async ({ page, open }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = async () => expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(320);
  const root = await open("settle-least-room");
  await fits();
  await pick(root, "I'll write the answer");
  await root.getByRole("textbox", { name: "The answer" }).fill("refund".repeat(MAX_OVERRIDE_CHARS).slice(0, MAX_OVERRIDE_CHARS));
  await fits();
  await save(root).click();
  await expect(settled(root)).toBeFocused();
  await fits();
});

test("the page the app shows has no way to settle a question", async ({ open }) => {
  const root = await open("sources-disagree");
  await expect(root.locator("blockquote")).toHaveCount(2);
  await expect(root.getByRole("radio")).toHaveCount(0);
});
