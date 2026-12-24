/**
 * "Your company" in the read-only demo (docs/specs/demo-samples.md), on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/demo-company.spec.ts`. The finished demo is walked in tests/hosted/demo.spec.ts.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const STATES = [
  "documents-empty", "documents-ready", "documents-least-room", "documents-not-added", "documents-too-many-requests", "ask-empty", "ask-ready", "ask-least-room",
  "ask-answered", "ask-disagreement", "ask-handed-off", "ask-questions-not-loaded", "evals-empty", "evals-ready", "example-company", "example-company-after",
];
const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`demo-your-company--${state}`);
      return page.locator("#storybook-root main");
    });
  },
});

const add = (root: Locator) => root.getByRole("button", { name: "Add the sample documents" });
const rows = (root: Locator) => root.locator("li[data-mark]");
const dropBox = (root: Locator) => root.locator("button").filter({ hasText: /documents here, or choose files|^Choose files/ });
const seen = (root: Locator, words: string | RegExp) => root.getByText(words).and(root.locator(":not([role=status])"));
const shelf = (page: Page) => page.locator("[data-shelf]");

test("the empty page has one filled button, no drop box, and no books", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("documents-empty");
  await expect(root).toContainText("In the demo, Canon works with six made-up documents from a climbing gym. Two of them disagree, and one can't be read.");
  await expect(root).toContainText("Canon has nothing to answer from yet.");
  await expect(add(root)).toHaveClass(/cds--btn--primary/);
  await expect(dropBox(root)).toHaveCount(0);
  await expect(root.getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(shelf(page)).toHaveCount(0);
});

test("the button fills the page one document at a time, and starting over empties it", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const root = await open("documents-empty");
  await add(root).focus();
  await page.keyboard.press("Enter");
  await expect(rows(root).filter({ hasText: "Waiting" }).first()).toBeVisible();
  await expect(root).toContainText("Made-up documents from Larkspur Climbing, a climbing gym. Canon read them on December 24, 2026, and saved what it found.");
  await expect(root.getByRole("heading", { level: 1, name: "Documents" })).toBeFocused();
  await expect(seen(root, "5 documents read, 198 rules.")).toBeVisible();
  await expect(root.getByRole("link", { name: "Ask a question" })).toHaveAttribute("href", "/mine/ask");
  await expect(dropBox(root)).toHaveCount(0);
  await expect(shelf(page)).toBeVisible();
  await root.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start over" }).click();
  await expect(add(root)).toBeVisible();
  await expect(shelf(page)).toHaveCount(0);
});

test("a file dropped on the page isn't opened", async ({ page, open }) => {
  const root = await open("documents-empty");
  const kept = await root.evaluate((main) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(["x"], "mine.pdf"));
    return !main.dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }));
  });
  expect(kept, "the browser was told not to open it").toBe(true);
  await expect(add(root)).toBeVisible();
  await expect(rows(root)).toHaveCount(0);
  expect(page.url()).toContain("documents-empty");
});

test("when the documents can't be fetched it says why, and the button stays", async ({ open }) => {
  for (const state of ["documents-not-added", "documents-too-many-requests"]) {
    const root = await open(state);
    await add(root).click();
    await expect(seen(root, /weren't added/).first()).toBeVisible();
    await expect(add(root)).toBeVisible();
    await expect(rows(root)).toHaveCount(0);
  }
});

test("Ask has nothing to ask before the documents, and the recorded questions after", async ({ open }) => {
  const before = await open("ask-empty");
  await expect(before.getByRole("link", { name: "Add documents" })).toHaveAttribute("href", "/mine/documents");
  await expect(before.getByRole("listitem")).toHaveCount(0);
  const after = await open("ask-ready");
  await expect(after).toContainText("A read-only demo of your company. Pick a question to see the answer Canon recorded for it.");
  await expect(after).toContainText("You can't type your own here, because no AI model runs in the demo.");
  await expect(after.getByRole("listitem")).toHaveCount(6);
  for (const words of ["How much is an Adult membership?", "How much notice do I need to cancel?", "Can I bring my dog?"]) await expect(after.getByRole("listitem").filter({ hasText: words }).first()).toBeVisible();
  await expect(after.getByRole("listitem").filter({ hasText: "How much is an Adult membership?" })).toHaveCount(2);
  await expect(after).not.toContainText("empty company");
});

test("a question handed off names the scan, and offers no way to add a document", async ({ open }) => {
  const root = await open("ask-handed-off");
  await expect(root).toContainText("signed-waiver-scan.pdf couldn't be read, so Canon can't say what's in it.");
  await expect(root.getByRole("link", { name: /Add a document/ })).toHaveCount(0);
});

test("the example companies lead to it, in other words once the documents are in", async ({ open }) => {
  const before = await open("example-company");
  await expect(before).toContainText("Or start with an empty company and add its documents.");
  await expect(before.getByRole("link", { name: "start with an empty company" })).toHaveAttribute("href", "/mine/documents");
  const after = await open("example-company-after");
  await expect(after).toContainText("Or go back to your company and its documents.");
  await expect(after.getByRole("link", { name: "go back to your company" })).toHaveAttribute("href", "/mine/documents");
});

test("Evals says where the scores are", async ({ open }) => {
  await expect(await open("evals-ready")).toContainText("Scores are shown for the two example companies only.");
  await expect(await open("evals-empty")).not.toContainText("Scores are shown for the two example companies only.");
});

test("no state scrolls sideways on a phone", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
  }
});
