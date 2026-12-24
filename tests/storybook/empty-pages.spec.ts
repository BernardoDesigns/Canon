/**
 * The pages of a person's own company while there is nothing to answer from (docs/specs/empty-pages.md), inside the real
 * app shell, on the built Storybook. The stories play back made-up replies.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const QUESTIONS = ["Can I bring a guest for free?", "How much notice do I need to cancel?", "Can I bring my dog?"];

const test = base.extend<{ open: (story: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (story) => {
      await openStory(story);
      return page.locator("#storybook-root main");
    });
  },
});

const box = (root: Locator) => root.getByLabel("Your question");
const askIt = async (root: Locator, question = "Can I bring my dog?") => {
  await box(root).fill(question);
  await root.getByRole("button", { name: "Ask", exact: true }).click();
};
const asks = (page: Page) => page.evaluate(() => (window as unknown as { asks?: number }).asks ?? 0);
const said = (page: Page, words: string) => expect(page.getByRole("status").filter({ hasText: words }).first()).toBeAttached();

for (const [state, note, way] of [
  ["empty", "No documents yet, so there is nothing to answer from.", "Add documents"],
  ["still-reading", "Canon is still reading your documents. You can ask when it is done.", "See how far it is"],
  ["no-rules", "Canon can't use your documents yet, so there is nothing to answer from.", "Go to Documents"],
] as const) {
  test(`Ask has no box, date or button while it can't answer: ${state}`, async ({ open }) => {
    const root = await open(`ask-your-company--${state}`);
    await expect(root.getByRole("heading", { level: 1, name: "Ask" })).toBeVisible();
    await expect(root).toContainText(note);
    await expect(root.getByRole("link", { name: way })).toHaveAttribute("href", "/mine/documents");
    await expect(root.locator("textarea, input, button")).toHaveCount(0);
  });
}

test("the box comes by itself when the reading is done, takes the focus of the link that went, and is said", async ({ page, open }) => {
  const root = await open("ask-your-company--reading-ends");
  await root.getByRole("link", { name: "See how far it is" }).focus();
  await expect(box(root)).toBeVisible({ timeout: 8000 });
  await expect(box(root)).toBeFocused();
  await said(page, "Your documents are ready.");
});

test("a reading that gives nothing changes the words, says them, and keeps the keyboard's place", async ({ page, open }) => {
  const root = await open("ask-your-company--reading-gives-nothing");
  await root.getByRole("link", { name: "See how far it is" }).focus();
  await expect(root).toContainText("Canon can't use your documents yet", { timeout: 8000 });
  await expect(root.getByRole("heading", { level: 1 })).toBeFocused();
  await said(page, "Canon can't use your documents yet, so there is nothing to answer from.");
});

test("a page that can't find out any more stops saying that Canon is reading", async ({ page, open }) => {
  const root = await open("ask-your-company--sign-in-ends");
  await expect(root).toContainText("still reading");
  await expect(box(root)).toBeVisible({ timeout: 8000 });
  const looks = () => page.evaluate(() => (window as unknown as { looks: number }).looks);
  const before = await looks();
  await page.waitForTimeout(5500);
  expect(await looks(), "it doesn't ask for ever").toBe(before);
  const lost = await open("ask-your-company--connection-lost");
  await page.waitForTimeout(6000);
  await expect(lost, "one lost look is no news").toContainText("still reading");
  await expect(box(lost)).toBeVisible({ timeout: 12000 });
});

test("the page says that it is loading, and shows its title", async ({ page, open }) => {
  const root = await open("ask-your-company--loading");
  await expect(root.getByRole("heading", { level: 1, name: "Ask" })).toBeVisible();
  await expect(root.locator("textarea")).toHaveCount(0);
  await said(page, "Loading your documents");
});

const go = (page: Page, to: string) => page.evaluate((name) => [...document.querySelectorAll<HTMLElement>("nav a")].find((a) => a.textContent === name)!.click(), to);

for (const [state, waitMs] of [["reading-more", 0], ["reading-more-ends", 5500]] as const) {
  test(`an answer Canon gave is still there after another page: ${state}`, async ({ page, open }) => {
    const root = await open(`ask-your-company--${state}`);
    // Asked once the newer documents are done, it is about those.
    await page.waitForTimeout(waitMs);
    await askIt(root);
    const title = root.getByRole("heading", { level: 1, name: "Your documents don't settle this" });
    await expect(title).toBeVisible();
    await go(page, "Wiki");
    await expect(title).toHaveCount(0);
    await go(page, "Ask");
    await expect(title).toBeVisible();
    await page.waitForTimeout(500);
    await expect(title).toBeVisible();
    expect(await asks(page)).toBe(1);
  });
}

test("an answer from before the documents changed stays while it is read, and its question is in the box at the next visit", async ({ page, open }) => {
  const root = await open("ask-your-company--newer-rules");
  await askIt(root);
  const title = root.getByRole("heading", { level: 1, name: "Your documents don't settle this" });
  await expect(title).toBeVisible();
  await page.waitForTimeout(5500);
  await expect(title).toBeVisible();
  await go(page, "Wiki");
  await go(page, "Ask");
  await expect(box(root)).toHaveValue("Can I bring my dog?");
  await expect(title).toHaveCount(0);
});

test("a failed question's message stays when the newer documents are done", async ({ page, open }) => {
  const root = await open("ask-your-company--ask-lost");
  await askIt(root);
  const message = root.getByText(/connection/i).first();
  await expect(message).toBeVisible();
  await page.waitForTimeout(5500);
  await expect(message).toBeVisible();
});

test("a first look that failed is tried again later", async ({ page, open }) => {
  await page.clock.install();
  const root = await open("ask-your-company--look-failed-once");
  await expect(box(root)).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(root).toContainText("No documents yet");
});

test("what another page saw is believed for a while, and then it looks again", async ({ page, open }) => {
  await page.clock.install();
  const root = await open("ask-your-company--samples");
  await expect(box(root)).toBeVisible();
  const looks = () => page.evaluate(() => (window as unknown as { looks: number }).looks);
  const before = await looks();
  const back = async () => {
    await go(page, "Wiki");
    await expect(box(root)).toHaveCount(0);
    await go(page, "Ask");
    await expect(box(root)).toBeVisible();
  };
  await back();
  expect(await looks()).toBe(before);
  await page.clock.fastForward(21_000);
  await back();
  await expect.poll(looks).toBe(before + 1);
});

test("a document that couldn't be read since the page opened is named too", async ({ open }) => {
  const root = await open("ask-your-company--reading-more-ends");
  await askIt(root);
  await expect(root).toContainText("signed-waiver-scan.pdf couldn't be read");
});

test("a reader who was elsewhere keeps their place when the box comes", async ({ page, open }) => {
  const root = await open("ask-your-company--reading-ends");
  const wiki = page.getByRole("link", { name: "Wiki", exact: true });
  await wiki.focus();
  await expect(box(root)).toBeVisible({ timeout: 8000 });
  await expect(wiki).toBeFocused();
});

test("with something to answer from the page is as ever, also while newer documents are read or when it can't find out", async ({ open }) => {
  for (const state of ["default", "reading-more", "look-failed"]) {
    const root = await open(`ask-your-company--${state}`);
    await expect(root).toContainText("Ask a question. Every answer quotes the document it comes from.");
    await expect(box(root)).toBeVisible();
    await expect(root).not.toContainText("Your company");
    await expect(root.getByText("Try one of these")).toHaveCount(0);
  }
});

test("a sample question fills the box and isn't sent, and the three go once one is", async ({ page, open }) => {
  const root = await open("ask-your-company--samples");
  await expect(root.getByRole("listitem")).toHaveText(QUESTIONS);
  await box(root).fill("Something else");
  await root.getByLabel("Date").fill("01/10/2026");
  await root.getByLabel("Date").press("Enter");
  await root.getByRole("button", { name: QUESTIONS[2] }).click();
  await expect(box(root)).toHaveValue(QUESTIONS[2]!);
  await expect(box(root)).toBeFocused();
  await expect(root.getByLabel("Date")).toHaveValue("01/10/2026");
  expect(await asks(page)).toBe(0);
  await root.getByRole("button", { name: "Ask", exact: true }).click();
  await root.getByRole("button", { name: "Ask another question" }).click();
  await expect(box(root)).toBeVisible();
  await expect(root.getByText("Try one of these")).toHaveCount(0);
  expect(await asks(page)).toBe(1);
});

test("a question sent after the documents went brings the empty page", async ({ page, open }) => {
  const root = await open("ask-your-company--gone-when-asked");
  await askIt(root);
  await page.waitForTimeout(300);
  await expect(root, "no card before the empty page").not.toContainText("wasn't answered");
  await expect(root).toContainText("No documents yet, so there is nothing to answer from.");
  await expect(root.locator("textarea")).toHaveCount(0);
  await expect(root.getByRole("heading", { level: 1 })).toBeFocused();
  await said(page, "No documents yet, so there is nothing to answer from.");
});

test("a question sent too early is back in the box, not sent, when the documents are ready", async ({ open }) => {
  const root = await open("ask-your-company--reading-when-asked");
  await askIt(root);
  await expect(root).toContainText("You can ask when it is done.");
  await expect(box(root)).toHaveValue("Can I bring my dog?", { timeout: 8000 });
  await expect(root.getByRole("group", { name: "Result" })).toHaveCount(0);
  await expect(root.getByRole("button", { name: "Ask", exact: true })).toBeEnabled();
});

for (const [state, line] of [
  ["default", null],
  ["one-unread", "signed-waiver-scan.pdf couldn't be read, so Canon can't say what's in it."],
  ["two-unread", "signed-waiver-scan.pdf and old-lease.pdf couldn't be read, so Canon can't say what's in them."],
  ["three-unread", "3 documents couldn't be read, so Canon can't say what's in them."],
] as const) {
  test(`a question no rule settles offers to add a document, with what couldn't be read: ${state}`, async ({ open }) => {
    const root = await open(`ask-your-company--${state}`);
    await askIt(root);
    await expect(root.getByRole("heading", { level: 1, name: "Your documents don't settle this" })).toBeVisible();
    await expect(root).toContainText("None of the documents Canon read mentions dogs");
    if (line) await expect(root).toContainText(line);
    else await expect(root).not.toContainText("couldn't be read");
    await expect(root.getByRole("button", { name: "Copy for a person" })).toBeVisible();
    await expect(root.getByRole("link", { name: "Add a document that does" })).toHaveAttribute("href", "/mine/documents");
  });
}

test("a question handed over for another reason keeps its title and offers no document", async ({ open }) => {
  const root = await open("ask-your-company--failed-check");
  await askIt(root);
  await expect(root.getByRole("heading", { level: 1, name: "The answer failed its grounding check" })).toBeVisible();
  await expect(root.getByRole("link", { name: "Add a document that does" })).toHaveCount(0);
  await expect(root).not.toContainText("couldn't be read");
});

for (const [state, note, way] of [
  ["wiki-empty", "No documents yet, so there are no rules to browse.", "Add documents"],
  ["wiki-still-reading", "Canon is still reading your documents. Its rules show here when it is done.", "See how far it is"],
  ["wiki-no-rules", "Canon can't use your documents yet, so there is nothing here.", "Go to Documents"],
  ["how-its-built-empty", "No documents yet, so there are no rules to browse.", "Add documents"],
  ["review-empty", "No documents yet, so nothing is open.", "Add documents"],
  ["review-still-reading", "Canon is still reading your documents. What they don't settle shows here when it is done.", "See how far it is"],
  ["review-no-rules", "Canon can't use your documents yet, so there is nothing here.", "Go to Documents"],
] as const) {
  test(`the other pages say why they are empty and give one way on: ${state}`, async ({ open }) => {
    const root = await open(`shell-your-company--${state}`);
    await expect(root.getByRole("heading", { level: 1, name: state.startsWith("review") ? "Review" : "Wiki" })).toBeVisible();
    await expect(root).toContainText(note);
    await expect(root.getByRole("link")).toHaveCount(1);
    await expect(root.getByRole("link", { name: way })).toHaveAttribute("href", "/mine/documents");
  });
}

for (const [state, title, filled] of [
  ["wiki-reading-ends", "Wiki", "What Canon knows about your company:"],
  ["how-its-built-reading-ends", /^How .+ is built$/, "Last updated"],
  ["review-reading-ends", "Review", "for your company. Canon files one"],
  ["review-reading-ends-clear", "Review", "Nothing is open for your company."],
] as const) {
  test(`the page fills by itself when the reading is done, and its title takes the focus of the link that went: ${state}`, async ({ page, open }) => {
    const root = await open(`shell-your-company--${state}`);
    await root.getByRole("link", { name: "See how far it is" }).focus();
    await expect(root).toContainText(filled, { timeout: 8000 });
    await expect(root.locator("[data-loading]")).toHaveCount(0);
    await expect(root.getByRole("heading", { level: 1, name: title })).toBeFocused();
    await said(page, "Your documents are ready.");
  });
}

test("the Wiki and Review show what they have while newer documents are read, or when they can't find out", async ({ open }) => {
  for (const state of ["wiki", "wiki-reading-more", "wiki-look-failed"]) await expect(await open(`shell-your-company--${state}`)).toContainText("What Canon knows about your company:");
  for (const state of ["review", "review-reading-more"]) await expect(await open(`shell-your-company--${state}`)).toContainText("for your company. Canon files one");
});

test("a question in your own Review shows what the documents say, and no form that would be refused", async ({ open }) => {
  let root = await open("shell-your-company--review");
  await expect(root).toContainText("for your company. Canon files one");
  root = await open("shell-your-company--review-question");
  await expect(root).toContainText("Settling a question works in the two example companies for now.");
  await expect(root.locator("form, textarea, input[type=radio]")).toHaveCount(0);
});

test("Evals says why there are no scores, and leads to an example company's", async ({ open }) => {
  const root = await open("shell-your-company--evals");
  await expect(root).toContainText("The test questions are about the two example companies, so there are no scores for your own documents.");
  await expect(root.getByRole("link", { name: "See an example company's scores" })).toHaveAttribute("href", "/halden-goods/evals");
});

for (const story of ["shell-your-company--wiki-empty", "shell-your-company--evals", "ask-your-company--empty", "ask-your-company--still-reading", "ask-your-company--samples", "ask-your-company--least-room", "ask-your-company--longest-string"]) {
  test(`${story} fits a phone`, async ({ page, open }) => {
    await page.setViewportSize(PHONE);
    const root = await open(story);
    if (story.endsWith("longest-string")) {
      await askIt(root);
      await expect(root).toContainText("couldn't be read");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
