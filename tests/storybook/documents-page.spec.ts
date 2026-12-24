/**
 * The Documents page (docs/specs/documents-page.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/documents-page.spec.ts`. The promise's `Kept when:` answer is asserted here
 * word for word. The stories play back made-up replies.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };
const STATES = [
  "default", "loading", "empty", "reading", "comparing", "disagreement", "no-rules", "ten-documents", "one-item", "longest-string", "least-room",
  "samples-ready", "samples-and-one-own", "signed-out", "load-failed", "hosted-copy", "setup-money-out", "day-money-out", "pages-failed", "several-at-once",
];

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`documents-documents-page--${state}`);
      return page.locator("#storybook-root main");
    });
  },
});

const FILE = { name: "guest-passes.docx", mimeType: "application/octet-stream", buffer: Buffer.from("x") };
const box = (root: Locator) => root.locator("button").filter({ hasText: /documents here, or choose files|^Choose files/ });
const rows = (root: Locator) => root.locator("li[data-mark]");
/** Words on the page, and not the ones only a screen reader is told. */
const seen = (root: Locator, words: string | RegExp) => root.getByText(words).and(root.locator(":not([role=status])"));
const title = (root: Locator) => root.getByRole("heading", { level: 1, name: "Documents" });
const said = (page: Page, words: string) => expect(page.getByRole("status").filter({ hasText: words }).first()).toBeAttached();

/** From here on a dropped thing with this name is a folder. */
const folder = (page: Page, name: string) =>
  page.evaluate((folderName) => {
    const real = DataTransferItem.prototype.webkitGetAsEntry;
    DataTransferItem.prototype.webkitGetAsEntry = function () {
      return this.getAsFile()?.name === folderName ? ({ isDirectory: true, name: folderName } as FileSystemEntry) : real.call(this);
    };
  }, name);

/** Files dropped on something, as a real drop. */
async function drop(page: Page, target: Locator, names: string[]) {
  const data = await page.evaluateHandle((all) => {
    const transfer = new DataTransfer();
    for (const name of all) transfer.items.add(new File(["x"], name));
    return transfer;
  }, names);
  return target.evaluate((to, dataTransfer) => {
    to.dispatchEvent(new DragEvent("dragover", { dataTransfer, bubbles: true, cancelable: true }));
    return to.dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }));
  }, data);
}

test("dropping the files is all it takes to have them read", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("empty");
  await expect(root).toContainText("Canon has nothing to answer from yet.");
  await expect(page.locator("[data-shelf]")).toHaveCount(0);
  await box(root).focus();
  await drop(page, box(root), ["membership-terms.pdf"]);
  await expect(seen(root, "Sending your documents")).toBeVisible();
  await expect(root).toContainText("Keep this page open until they are sent.");
  await expect(box(root)).toHaveCount(0);
  await expect(title(root)).toBeFocused();
  await expect(seen(root, "Reading your documents, 0 of 6 done")).toBeVisible();
  await expect(root).toContainText("You can leave this page. Canon keeps reading.");
  await said(page, "Reading your documents");
  await expect(seen(root, "Comparing your documents")).toBeVisible();
  await expect(seen(root, "5 documents read, 22 rules.")).toBeVisible();
  await said(page, "5 documents read, 22 rules.");
  await expect(title(root)).toBeFocused();
  await expect(root.getByRole("link", { name: "Ask a question" })).toHaveAttribute("href", "/mine/ask");
  await root.getByRole("link", { name: "Ask a question" }).click({ trial: true });
  expect((await root.getByRole("link", { name: "Ask a question" }).boundingBox())!.height, "tall enough for a finger").toBeGreaterThanOrEqual(24);
  await expect(page.locator("[data-shelf]"), "the bookshelf, without a reload").toBeVisible();
  await expect(box(root)).toBeVisible();
});

const samplesButton = (root: Locator) => root.getByRole("button", { name: "Add the sample documents" });

test("one button adds the samples, whose results come in one by one and never as being read", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const root = await open("empty");
  await expect(root.getByRole("heading", { level: 2, name: "No documents handy?" })).toBeVisible();
  await expect(root).toContainText("Use six made-up documents from a climbing gym. Two of them disagree, and one can't be read.");
  // Every word the page shows from the press on.
  await root.evaluate((main) => {
    const w = window as unknown as { words: string[] };
    w.words = [];
    new MutationObserver(() => w.words.push((main as HTMLElement).innerText)).observe(main, { childList: true, subtree: true, characterData: true });
  });
  await samplesButton(root).focus();
  await page.keyboard.press("Enter");
  await expect(seen(root, "Adding the sample documents")).toBeVisible();
  await expect(rows(root)).toHaveCount(0);
  await expect(box(root)).toHaveCount(0);
  await expect(samplesButton(root)).toHaveCount(0);
  await expect(title(root)).toBeFocused();
  await said(page, "Adding the sample documents");
  await expect(root).not.toContainText("Canon has nothing to answer from yet.");
  await expect(seen(root, "Adding the sample documents, 2 of 6 done")).toBeVisible();
  await expect(rows(root).nth(1)).toContainText("31 rules");
  await expect(rows(root).nth(2)).toContainText("Waiting");
  await expect(root).toContainText("Made-up documents from Larkspur Climbing, a climbing gym. Canon read them on December 24, 2026, and saved what it found.");
  await expect(seen(root, "5 documents read, 198 rules.")).toBeVisible();
  await said(page, "5 documents read, 198 rules.");
  await expect(root.getByRole("link", { name: "Ask a question" })).toBeVisible();
  await expect(box(root)).toBeVisible();
  await expect(samplesButton(root)).toHaveCount(0);
  await expect(page.locator("[data-shelf]")).toBeVisible();
  const words = await page.evaluate(() => (window as unknown as { words: string[] }).words);
  expect(words.length).toBeGreaterThan(5);
  expect(words.filter((w) => /Reading/.test(w))).toEqual([]);
});

test("the samples show all at once for someone who wants less motion", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const root = await open("empty");
  await samplesButton(root).click();
  await expect(rows(root).first()).toBeVisible();
  expect(await rows(root).filter({ hasText: "Waiting" }).count()).toBe(0);
  await expect(seen(root, "5 documents read, 198 rules.")).toBeVisible();
});

test("starting over while the samples come in empties the page, and the button is back", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const root = await open("empty");
  await samplesButton(root).click();
  await expect(rows(root).first()).toBeVisible();
  await root.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start over" }).click();
  await expect(samplesButton(root)).toBeVisible();
  await expect(rows(root)).toHaveCount(0);
});

test("samples that couldn't be added say why, and the button stays", async ({ open }) => {
  const root = await open("samples-not-added");
  await samplesButton(root).click();
  await expect(seen(root, "The sample documents weren't added")).toBeVisible();
  await expect(samplesButton(root)).toBeVisible();
  await expect(box(root)).toBeVisible();
});

test("a lost reply isn't called a failure when the samples were added", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const root = await open("samples-reply-lost");
  await samplesButton(root).click();
  await expect(rows(root)).toHaveCount(6);
  await expect(seen(root, "5 documents read, 198 rules.")).toBeVisible();
  await expect(root).not.toContainText("weren't added");
});

test("a second press goes on while its reply is slow, and ends", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const root = await open("samples-second-press");
  await samplesButton(root).click();
  await expect(seen(root, "The sample documents weren't added")).toBeVisible();
  await samplesButton(root).click();
  await expect(seen(root, "5 documents read, 198 rules.")).toBeVisible({ timeout: 10_000 });
  await expect(seen(root, "Adding the sample documents")).toHaveCount(0);
  await expect(root).not.toContainText("weren't added");
});

test("a page opened while another tab adds the samples says so, and never that Canon reads", async ({ open }) => {
  const root = await open("samples-elsewhere");
  await expect(seen(root, "Adding the sample documents")).toBeVisible();
  await expect(root).not.toContainText("Reading");
  await expect(seen(root, "5 documents read, 198 rules.")).toBeVisible();
});

test("samples asked for while another tab reads show that reading", async ({ open }) => {
  const root = await open("samples-busy");
  await samplesButton(root).click();
  await expect(seen(root, "The sample documents weren't added")).toBeVisible();
  await expect(seen(root, "Canon is still reading. Add these when it is done.")).toBeVisible();
  await expect(seen(root, "Reading your documents, 2 of 6 done")).toBeVisible();
});

test("the box is one button that opens the file chooser by keyboard, for many files of any kind", async ({ page, open }) => {
  const root = await open("sending");
  const chooser = page.waitForEvent("filechooser");
  await box(root).focus();
  await page.keyboard.press("Enter");
  const files = await chooser;
  expect(files.isMultiple()).toBe(true);
  expect(await files.element().getAttribute("accept")).toBeFalsy();
  await files.setFiles([FILE]);
  await expect(seen(root, "Sending your documents")).toBeVisible();
});

test("a file dropped beside the box does nothing", async ({ page, open }) => {
  const root = await open("empty");
  expect(await drop(page, title(root), ["house-rules.html"]), "the browser may open it").toBe(false);
  await expect(box(root)).toBeVisible();
  await expect(seen(root, "Sending your documents")).toHaveCount(0);
});

test("each document says how it stands in words beside its icon", async ({ open }) => {
  const root = await open("default");
  await expect(rows(root)).toHaveCount(6);
  await expect(rows(root).nth(0)).toContainText("9 rulesPages 3 and 4 are pictures, so they weren't read");
  await expect(rows(root).nth(1)).toContainText("3 older wordings, kept for past dates");
  await expect(rows(root).nth(4)).toContainText("Disagrees with membership-terms.pdf");
  await expect(rows(root).nth(5)).toContainText("A picture of a page, with no words to quote");
});

test("files that weren't taken are named with their reason, and closing that gives the focus to the box", async ({ page, open }) => {
  const root = await open("files-refused");
  await drop(page, box(root), ["wall-map.png"]);
  await expect(seen(root, "4 files weren't added")).toBeVisible();
  for (const why of ["wall-map.png is not a PDF, Word, web page or Markdown file", "insurance-policy.pdf is over 5 MB", "house-rules.html is already here", "price-list.pdf didn't fit, 10 is the most"]) {
    await expect(root.getByRole("listitem").filter({ hasText: why })).toBeVisible();
  }
  await said(page, "4 files weren't added. wall-map.png is not a PDF");
  await expect(box(root)).toBeVisible();
  await root.getByRole("button", { name: /close/i }).click();
  await expect(seen(root, "4 files weren't added")).toHaveCount(0);
  await expect(box(root)).toBeFocused();
});

test("a dropped folder is named, with what to do", async ({ page, open }) => {
  const root = await open("empty");
  await folder(page, "Policies");
  await drop(page, box(root), ["Policies"]);
  await expect(seen(root, "1 file wasn't added")).toBeVisible();
  await expect(seen(root, "Policies is a folder. Drop the files in it")).toBeVisible();
  await expect(box(root)).toBeVisible();
});

test("a folder dropped with a file: the file is read and the folder is named", async ({ page, open }) => {
  const root = await open("empty");
  await folder(page, "Policies");
  await drop(page, box(root), ["Policies", "guest-passes.docx"]);
  await expect(seen(root, "Reading your documents, 0 of 6 done")).toBeVisible();
  await expect(seen(root, "Policies is a folder. Drop the files in it")).toBeVisible();
});

test("a folder dropped with a file that couldn't be sent doesn't hide why", async ({ page, open }) => {
  const root = await open("send-failed");
  await folder(page, "Policies");
  await drop(page, box(root), ["Policies", "guest-passes.docx"]);
  await expect(seen(root, "Your documents weren't added")).toBeVisible();
  await expect(seen(root, "Policies is a folder. Drop the files in it")).toBeVisible();
});

test("while documents are being read, asking the same question again asks, and doesn't open the answer from before them", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("ask-while-reading");
  const menu = (name: string) => page.getByRole("navigation").getByRole("link", { name, exact: true });
  const asks = () => page.evaluate(() => (window as unknown as { asks?: number }).asks ?? 0);
  const ask = root.getByRole("button", { name: "Ask", exact: true });
  const question = root.getByRole("textbox", { name: "Your question" });
  const answer = root.getByRole("group", { name: /^Answer to/ });
  const another = root.getByRole("button", { name: "Ask another question" });
  const again = async () => {
    await ask.click();
    await expect(answer).toBeVisible();
  };
  await menu("Ask").click();
  await question.fill("How many days do I have to return something?");
  await again();
  await another.click();
  await again();
  await another.click();
  expect(await asks(), "nothing changed, so the answer only opens again").toBe(1);
  await menu("Documents").click();
  await drop(page, box(root), ["guest-passes.docx"]);
  await expect(seen(root, "Reading your documents, 5 of 6 done")).toBeVisible();
  await menu("Ask").click();
  await again();
  expect(await asks()).toBe(2);
});

test("a sign-in that ends while reading shows the panel, says so and keeps the focus on the page", async ({ page, open }) => {
  await page.clock.install();
  const root = await open("sign-in-ends");
  await root.getByRole("button", { name: "Start over" }).focus();
  await page.clock.runFor(5100);
  await expect(seen(root, "Your documents didn't load")).toBeVisible();
  await page.clock.runFor(500);
  await said(page, "Your documents didn't load.");
  await expect(title(root)).toBeFocused();
});

test("what ran out is said also while a refusal stands", async ({ page, open }) => {
  const root = await open("refused-and-failed");
  await drop(page, box(root), ["wall-map.png", "house-rules.html"]);
  await said(page, "4 files weren't added.");
  await said(page, "Canon couldn't reach the model for 1 document.");
});

test("a drop over 50 MB is never sent", async ({ page, open }) => {
  const root = await open("empty");
  await root.locator("input[type=file]").evaluate((input: HTMLInputElement) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(51 * 1024 * 1024)], "video.pdf"));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(seen(root, "That is more than 50 MB at once. Nothing was added.")).toBeVisible();
  await expect(box(root)).toBeVisible();
  await expect(page.getByText("Sending your documents")).toHaveCount(0);
});

test("a lost connection keeps the list, says so, and asks until it is back", async ({ page, open }) => {
  await page.clock.install();
  const root = await open("connection-lost");
  await expect(rows(root)).toHaveCount(6);
  await page.clock.runFor(5100);
  await expect(seen(root, "The connection to Canon was lost.")).toBeVisible();
  await expect(seen(root, "Canon may still be reading.")).toBeVisible();
  await expect(rows(root)).toHaveCount(6);
  await page.clock.runFor(5100);
  await page.clock.runFor(5100);
  await expect(seen(root, "5 documents read, 22 rules.")).toBeVisible();
  await expect(seen(root, "The connection to Canon was lost.")).toHaveCount(0);
});

test("a reply that breaks off says nothing, and the page goes on by asking", async ({ page, open }) => {
  const root = await open("reply-breaks-off");
  await drop(page, box(root), ["membership-terms.pdf"]);
  await expect(seen(root, "Reading your documents, 1 of 6 done")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(seen(root, "Reading your documents, 1 of 6 done")).toBeVisible();
  await expect(seen(root, /lost|weren't added/)).toHaveCount(0);
});

test("another tab's reading is shown when a drop is refused because of it", async ({ page, open }) => {
  const root = await open("busy-elsewhere");
  await drop(page, box(root), ["guest-passes.docx"]);
  await expect(seen(root, "Canon is still reading. Add these when it is done.")).toBeVisible();
  await expect(seen(root, "Reading your documents, 2 of 6 done")).toBeVisible();
});

test("a drop that couldn't be sent says why, and the box stays", async ({ page, open }) => {
  const root = await open("send-failed");
  await drop(page, box(root), ["guest-passes.docx"]);
  await expect(seen(root, "Your documents weren't added")).toBeVisible();
  await expect(box(root)).toBeVisible();
});

test("the first look failing has a way on", async ({ open }) => {
  const root = await open("load-failed");
  await expect(seen(root, "Your documents didn't load")).toBeVisible();
  await root.getByRole("button", { name: "Try again" }).click();
  await expect(rows(root)).toHaveCount(6);
});

test("signing in comes back here", async ({ open }) => {
  const root = await open("signed-out");
  await expect(root.getByRole("link").last()).toHaveAttribute("href", /mine(%2F|\/)documents/);
  await expect(box(root)).toHaveCount(0);
});

test("a hosted copy and a full company have no box, and say why", async ({ open }) => {
  let root = await open("hosted-copy");
  await expect(root).toContainText("Adding your own documents works in a local copy of Canon for now.");
  await expect(box(root)).toHaveCount(0);
  root = await open("ten-documents");
  await expect(root).toContainText("That is all 10 documents. Start over to use others.");
  await expect(box(root)).toHaveCount(0);
});

const dialog = (page: Page) => page.getByRole("dialog", { name: "Start over?" });

test("starting over empties the page, by keyboard alone", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("start-over");
  await expect(page.locator("[data-shelf]")).toBeVisible();
  await root.getByRole("button", { name: "Start over" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toContainText("This removes all 6 documents and everything Canon got from them. It can't be undone.");
  await expect(dialog(page).getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(root.getByRole("button", { name: "Start over" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(seen(root, "Canon has nothing to answer from yet.")).toBeVisible();
  await expect(rows(root)).toHaveCount(0);
  await expect(title(root)).toBeFocused();
  await said(page, "Your company is empty.");
  await expect(page.locator("[data-shelf]")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/modal-open/);
});

test("while it empties the dialog can't be closed, and the red button keeps the focus", async ({ page, open }) => {
  const root = await open("starting-over");
  await root.getByRole("button", { name: "Start over" }).click();
  await dialog(page).getByRole("button", { name: "Start over" }).click();
  const red = dialog(page).getByRole("button", { name: "Starting over" });
  const color = (of: Locator) => of.evaluate((el) => getComputedStyle(el).color);
  expect(await color(red.getByText("Starting over")), "readable on red").toBe(await color(red));
  expect(await red.locator(".cds--loading__stroke").evaluate((el) => getComputedStyle(el).stroke), "the ring too").toBe(await color(red));
  await expect(red).toBeFocused();
  await page.keyboard.press("Escape");
  await dialog(page).getByRole("button", { name: "Close" }).click();
  await dialog(page).getByRole("button", { name: "Cancel" }).click({ force: true });
  await expect(red).toBeVisible();
});

test("when starting over fails the dialog says so and can be closed", async ({ page, open }) => {
  const root = await open("start-over-fails");
  await root.getByRole("button", { name: "Start over" }).click();
  await dialog(page).getByRole("button", { name: "Start over" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("It didn't work.");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(rows(root)).toHaveCount(6);
});

test("the 50¢ takes the box away and offers no button, the day's $2 keeps the box", async ({ open }) => {
  let root = await open("setup-money-out");
  await expect(seen(root, /This company has used the 50¢ it may spend/)).toBeVisible();
  await expect(box(root)).toHaveCount(0);
  await expect(root.getByRole("button", { name: /Read the rest|Try again/ })).toHaveCount(0);
  root = await open("day-money-out");
  await expect(seen(root, /Canon gets a new \$2 every day at [78] PM Eastern\./)).toBeVisible();
  await expect(box(root)).toBeVisible();
  await expect(root.getByRole("button", { name: "Read the rest" })).toBeVisible();
});

test("the rest is read after a stop in the middle, and the title takes the focus", async ({ page, open }) => {
  const root = await open("stopped-in-the-middle");
  await said(page, "2 documents are still waiting.");
  await root.getByRole("button", { name: "Read the rest" }).press("Enter");
  await expect(title(root)).toBeFocused();
  await expect(seen(root, "Sending your documents")).toHaveCount(0);
  await expect(seen(root, "5 documents read, 22 rules.")).toBeVisible();
});

test("trying again that fails says why, and can be tried once more", async ({ open }) => {
  const root = await open("some-failed");
  await expect(seen(root, "Canon couldn't reach the model for 2 documents.")).toBeVisible();
  await root.getByRole("button", { name: "Try again" }).click();
  await expect(seen(root, "Canon didn't start reading")).toBeVisible();
  await expect(root.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("several at once are one warning with one button, under what was read", async ({ open }) => {
  const root = await open("several-at-once");
  await expect(root.getByRole("button", { name: /Read the rest|Try again/ })).toHaveCount(1);
  const [read, warning] = [await seen(root, "3 documents read").boundingBox(), await seen(root, /50¢/).boundingBox()];
  expect(read!.y).toBeLessThan(warning!.y);
});

test("Documents is in the menu of a person's own company, between Wiki and Review", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  await open("default");
  await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("link")).toHaveText(["Ask", "Wiki", "Documents", "Review", "Evals"]);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE });
  test("the box only offers to choose", async ({ open }) => {
    const root = await open("empty");
    await expect(box(root)).toHaveText("Choose files");
    await expect(seen(root, "Drop documents here")).toHaveCount(0);
  });
});

for (const state of STATES) {
  test(`${state} fits a narrow window without a sideways scroll`, async ({ page, open }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(state);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
