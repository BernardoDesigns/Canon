/**
 * The live Ask page (docs/specs/s4b-2a-live-asking.md), inside the real app shell, on the
 * built Storybook. Run with `npm run test:storybook`. The recorded-answer page is in
 * demo-page.spec.ts.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const STATES = [
  "idle", "question-typed", "near-the-length-limit", "too-long", "date-picked", "pending", "still-working", "answered-today",
  "answered-past-date", "low-confidence", "answered-question-edited", "answered-date-changed", "handed-off", "handoff-with-no-reason",
  "one-citation", "four-citations", "longest-string", "failed", "network-error", "too-many-requests", "too-many-requests-wait-over",
  "signed-out", "session-ended", "session-ended-with-date", "not-on-the-list", "session-ended-longest-string", "session-ended-shortest-question",
  "question-kept-through-sign-in", "question-kept-without-date", "question-cleared-by-another-account", "storage-blocked", "arrived-after-scroll", "answer-late", "company-switched-while-pending", "double-click", "enter-held-down", "hover", "focus", "disabled",
] as const;
type State = (typeof STATES)[number];

const PHONE = { width: 375, height: 667 };
const RETURNS = "How many days do I have to return something?";
const STATUS_OF_ASKING = "Asking…";

/** `open` shows a state and waits for its play function, which must not fail. */
const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-live-page--${state}`);
      return page.locator("#storybook-root");
    });
  },
});

const question = (root: Locator) => root.getByRole("textbox", { name: "Your question" });
const ask = (root: Locator) => root.getByRole("button", { name: "Ask", exact: true });
const result = (root: Locator) => root.getByRole("group", { name: /^(Answer to|Result)/ });
/** The page's one polite region, beside the box. The retry button and the copy button have their own. */
const said = (root: Locator) => root.locator(":has(> .cds--form-item) > [role=status]");
const box = async (target: Locator) => (await target.boundingBox())!;

test("no state scrolls sideways at 375px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
  }
});

test("before anything is typed there is a box, a date that reads today in UTC, and a disabled Ask that can still be reached", async ({ open }) => {
  const root = await open("idle");
  await expect(question(root)).toBeVisible();
  await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 22, 2026 (UTC)");
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  await expect(ask(root)).not.toHaveAttribute("disabled");
  await ask(root).focus();
  await expect(ask(root)).toBeFocused();
  await ask(root).press("Enter");
  await expect(result(root)).toHaveCount(0);
  await expect(ask(root)).toBeFocused();
});

test("Ask is disabled for spaces only, and enabled for a question", async ({ open }) => {
  const root = await open("idle");
  await question(root).fill("   \n  ");
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  await question(root).fill(RETURNS);
  await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
});

test("the count appears on the 900th character, moves nothing, and is said once, not on every key", async ({ open }) => {
  const root = await open("idle");
  await question(root).fill("x".repeat(899));
  await expect(root.getByText(/of 1,000 characters/)).toHaveCount(0);
  const [before, after] = [await box(question(root)), await box(ask(root))];
  await question(root).press("x");
  await expect(root.getByText("900 of 1,000 characters", { exact: true })).toBeVisible();
  expect(await box(question(root))).toEqual(before);
  expect(await box(ask(root))).toEqual(after);
  await expect(said(root)).toHaveText("900 of 1,000 characters");
  await question(root).press("x");
  await expect(root.getByText("901 of 1,000 characters", { exact: true })).toBeVisible();
  // The count itself is no live region, and what was said is still the first count.
  await expect(said(root)).toHaveText("900 of 1,000 characters");
  expect(await root.getByText("901 of 1,000 characters", { exact: true }).evaluate((el) => el.closest("[aria-live], [role=status], [role=alert]"))).toBeNull();
});

test("past 1,000 Ask and the box don't move either", async ({ open }) => {
  const root = await open("idle");
  await question(root).fill("x".repeat(1000));
  const [before, after] = [await box(question(root)), await box(ask(root))];
  await question(root).press("x");
  await expect(root.locator("p", { hasText: "Remove 1 character to ask." })).toBeVisible();
  expect(await box(question(root))).toEqual(before);
  expect(await box(ask(root))).toEqual(after);
});

test("a date typed in a format that can't be read is never swapped for today without saying so", async ({ open }) => {
  const root = await open("idle");
  await question(root).fill(RETURNS);
  await root.getByLabel("Date").fill("2026-01-10");
  await root.getByLabel("Date").press("Enter");
  await expect(root.getByText(/That isn't a date as mm\/dd\/yyyy/)).toBeVisible();
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  // The dimmed Ask carries the reason.
  const reason = await ask(root).getAttribute("aria-describedby");
  await expect(root.locator(`[id="${reason}"]`)).toContainText("That isn't a date");
  await root.getByLabel("Date").fill("01/10/2026");
  await root.getByLabel("Date").press("Tab");
  await expect(root.getByText(/That isn't a date/)).toHaveCount(0);
  await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
});

test("past 1,000 it says how many to cut, offers Copy for a person, keeps the text, and pressing Ask goes back to the box", async ({ open, openStory, page }) => {
  const root = await open("too-long");
  await expect(root.locator("p", { hasText: "1,012 of 1,000 characters. Remove 12 characters to ask." })).toBeVisible();
  await expect(root.getByRole("button", { name: "Copy for a person" })).toBeVisible();
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  expect((await question(root).inputValue()).length).toBe(1012);
  // What blocks Ask shows on the box too, and the date says how to type one.
  // The box is focused, so what rings it is Carbon's focus color, in both themes.
  await expect(question(root)).toBeFocused();
  const ring = (page: Page) =>
    page.evaluate(() => {
      const probe = Object.assign(document.createElement("i"), { style: "color: var(--canon-color-focus)" });
      document.body.append(probe);
      const focus = getComputedStyle(probe).color;
      probe.remove();
      const box = getComputedStyle(document.querySelector("textarea")!);
      return { focus, outline: box.outlineColor, style: box.outlineStyle };
    });
  const light = await ring(page);
  expect(light.style).toBe("solid");
  expect(light.outline).toBe(light.focus);
  await openStory("ask-live-page--too-long", "dark");
  const dark = await ring(page);
  expect(dark.outline).toBe(dark.focus);
  expect(dark.focus).not.toBe(light.focus);
  await expect(root.getByText("Type it as mm/dd/yyyy, or pick a day.")).toBeVisible();
  await expect(question(root)).toBeFocused();
});

test("it is said when the question goes past 1,000, and once when it comes back under", async ({ open }) => {
  const root = await open("idle");
  await question(root).fill("x".repeat(1000));
  await expect(said(root)).toHaveText("1,000 of 1,000 characters");
  await question(root).press("x");
  await expect(said(root)).toHaveText("1,001 of 1,000 characters. Remove 1 character to ask.");
  await question(root).press("x");
  await question(root).press("Backspace");
  await question(root).press("Backspace");
  await expect(said(root)).toHaveText("Back under the limit.");
  await question(root).press("Backspace");
  await expect(said(root)).toHaveText("Back under the limit.");
});

test("when the question comes back under 1,000 with the focus on Copy for a person, which goes, the focus moves to Ask", async ({ open }) => {
  const root = await open("idle");
  await question(root).fill("x".repeat(1001));
  await root.getByRole("button", { name: "Copy for a person" }).focus();
  // Cut back while the focus stays on the button, as an undo or a dictation tool can do.
  await question(root).evaluate((box: HTMLTextAreaElement) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, "x".repeat(999));
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(root.getByRole("button", { name: "Copy for a person" })).toHaveCount(0);
  await expect(ask(root)).toBeFocused();
});

test("a date is sent only when picked, and the card says which day it answers for", async ({ open }) => {
  const picked = await open("answered-past-date");
  await expect(result(picked)).toContainText("As of January 10, 2026");
  await expect(result(picked)).toContainText("Quoted from source");
  const today = await open("answered-today");
  await expect(result(today)).toContainText("As of today, November 22, 2026 (UTC)");
  await expect(result(today)).toContainText("Quoted from source");
});

test("while it waits, the box is read-only and shows the question, there is no cancel and no progress bar, and Asking… is said once", async ({ open }) => {
  const root = await open("pending");
  await expect(question(root)).toHaveAttribute("readonly", "");
  await expect(question(root)).toHaveValue(RETURNS);
  await expect(root.locator(".cds--inline-loading__text")).toHaveText(STATUS_OF_ASKING);
  await expect(said(root)).toHaveText(STATUS_OF_ASKING);
  await expect(root.getByRole("button", { name: /cancel|stop/i })).toHaveCount(0);
  await expect(root.getByRole("progressbar")).toHaveCount(0);
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  // Carbon's loading indicator is assertive by default, which would say it a second time.
  await expect(root.locator(".cds--inline-loading")).toHaveAttribute("aria-live", "off");
});

test("after the wait it says Still working, and says it once", async ({ open }) => {
  const root = await open("still-working");
  const still = "Still working. An answer can take about two minutes. Your question is already counted, so asking again won't speed it up.";
  await expect(root.locator(".cds--inline-loading__text")).toHaveText(still);
  await expect(said(root)).toHaveText(still);
});

test("an answer takes the focus, is named for the question, and nothing else is announced", async ({ open }) => {
  const root = await open("answered-today");
  await expect(result(root)).toBeFocused();
  await expect(root.getByRole("group", { name: `Answer to: ${RETURNS}`, exact: true })).toHaveCount(1);
  await expect(said(root)).toHaveText("");
});

test("a long question names its answer by the last word before 80, and ends in an ellipsis", async ({ open }) => {
  const root = await open("longest-string");
  const name = await result(root).getAttribute("aria-label");
  expect(name).toMatch(/^Answer to: .{1,80}…$/);
  await expect(result(root)).toBeFocused();
});

test("after an answer the question stays in the box, selected, and Ask waits for a change", async ({ open }) => {
  const root = await open("answered-today");
  expect(await question(root).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd, el.value.length])).toEqual([0, RETURNS.length, RETURNS.length]);
  await question(root).focus();
  expect(await question(root).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, RETURNS.length]);
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  const describedby = await ask(root).getAttribute("aria-describedby");
  await expect(root.locator(`[id="${describedby}"]`)).toHaveText("Change the question or date to ask again.");
});

test("changing the question or the date lets Ask ask again", async ({ open }) => {
  for (const state of ["answered-question-edited", "answered-date-changed"] as const) {
    const root = await open(state);
    await expect(ask(root), state).toHaveAttribute("aria-disabled", "false");
    await expect(ask(root), state).not.toHaveAttribute("aria-describedby");
  }
});

test("the hint doesn't move the box or Ask at 375px", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  // Where they are on the page, not on the screen: an answer scrolls the page to itself.
  const onPage = async (target: Locator) => {
    const { x, y, width, height } = await box(target);
    return { x, y: y + (await page.evaluate(() => window.scrollY)), width, height };
  };
  const root = await open("question-typed");
  const [boxBefore, askBefore] = [await onPage(question(root)), await onPage(ask(root))];
  const answered = await open("answered-today");
  expect(await onPage(question(answered))).toEqual(boxBefore);
  expect(await onPage(ask(answered))).toEqual(askBefore);
});

test("a handoff shows the card's Copy for a person and no Ask again; a missing reason says so", async ({ open }) => {
  for (const state of ["handed-off", "handoff-with-no-reason"] as const) {
    const root = await open(state);
    await expect(result(root).getByRole("button", { name: "Copy for a person" }), state).toBeVisible();
    await expect(root.getByRole("button", { name: /Ask again/ }), state).toHaveCount(0);
  }
  const none = await open("handoff-with-no-reason");
  await expect(result(none)).toContainText("No reason was given. A person needs to look at this one.");
});

test("one citation, four citations", async ({ open }) => {
  await expect(result(await open("one-citation")).locator("blockquote")).toHaveCount(1);
  await expect(result(await open("four-citations")).locator("blockquote")).toHaveCount(4);
});

test("a server error and a lost connection offer Copy for a person and Ask again, and the failure's alert comes after the focus", async ({ open }) => {
  for (const [state, why] of [["failed", "Something went wrong on Canon's side."], ["network-error", "The connection to Canon was lost."]] as const) {
    const root = await open(state);
    await expect(result(root), state).toBeFocused();
    // The same date line as an answer's.
    await expect(result(root), state).toContainText("As of today, November 22, 2026 (UTC)");
    // Carbon's text area has an empty alert of its own, so the failure's is looked for in the result.
    await expect(result(root).getByRole("alert"), state).toContainText(why);
    await expect(result(root).getByRole("alert"), state).toHaveCount(1);
    await expect(result(root).getByRole("button", { name: "Copy for a person" }), state).toBeVisible();
    await expect(result(root).getByRole("button", { name: "Ask again" }), state).toHaveAttribute("aria-disabled", "false");
    await expect(ask(root), state).toHaveAttribute("aria-disabled", "false");
  }
});

test("too many requests disables Ask and Ask again through the wait, and says when it is over", async ({ open }) => {
  const root = await open("too-many-requests");
  await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
  await expect(result(root).getByRole("button", { name: /^Ask again/ })).toHaveAttribute("aria-disabled", "true");
  await expect(result(root).getByRole("button", { name: "Copy for a person" })).toBeVisible();
  const over = await open("too-many-requests-wait-over");
  await expect(ask(over)).toHaveAttribute("aria-disabled", "false");
  await expect(over.getByRole("button", { name: "Ask again" })).toHaveAttribute("aria-disabled", "false");
  await expect(over.getByRole("status").filter({ hasText: "You can ask again now." })).toHaveCount(1);
});

test("one press sends one request, for a double click and for Enter held down", async ({ open }) => {
  // The stories' play functions count the requests and fail if there is more than one.
  for (const state of ["double-click", "enter-held-down"] as const) await open(state);
});

test("pressing Ask on Ask keeps the focus there through the wait", async ({ open, page }) => {
  const root = await open("answer-late");
  await ask(root).focus();
  await ask(root).press("Enter");
  await expect(question(root)).toHaveAttribute("readonly", "");
  await expect(ask(root)).toBeFocused();
  await expect(result(root)).toBeFocused({ timeout: 3000 });
  expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toMatch(/^Answer to/);
});

test.describe("an answer that comes late", () => {
  test("once the focus has moved on, it stays where it is and the answer is named in the live region", async ({ open }) => {
    const root = await open("answer-late");
    await ask(root).focus();
    await ask(root).press("Enter");
    await root.getByLabel("Date").focus();
    await expect(result(root)).toBeVisible({ timeout: 3000 });
    await expect(root.getByLabel("Date")).toBeFocused();
    await expect(said(root)).toHaveText(`Answer to: ${RETURNS}`);
  });

  test("once the reader has scrolled by hand more than 40px, it takes neither the focus nor the scroll", async ({ open, page }) => {
    const root = await open("arrived-after-scroll");
    await expect(result(root)).not.toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(40);
    await expect(said(root)).toHaveText(`Answer to: ${RETURNS}`);
  });

  test("a scroll the page makes itself doesn't count", async ({ open, page }) => {
    const root = await open("answer-late");
    await question(root).fill(RETURNS);
    await ask(root).press("Enter");
    await page.evaluate(() => window.scrollTo(0, 120));
    await expect(result(root)).toBeFocused({ timeout: 3000 });
  });
});

test("an answer that arrives after the company is switched never shows under the other one", async ({ open, page }) => {
  const root = await open("company-switched-while-pending");
  await expect(root.getByRole("heading", { name: "Ask" })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(result(root)).toHaveCount(0);
  await expect(question(root)).toHaveValue("");
  await expect(root.getByText("Ask Brightwater Labs a question")).toBeVisible();
});

test("nothing above the answer moves when it arrives", async ({ open, page }) => {
  const root = await open("answer-late");
  const above = [question(root), root.getByLabel("Date"), ask(root)];
  const onPage = async () => Promise.all(above.map(async (it) => ({ ...(await box(it)), y: (await box(it)).y + (await page.evaluate(() => window.scrollY)) })));
  const before = await onPage();
  await ask(root).focus();
  await ask(root).press("Enter");
  await expect(result(root)).toBeFocused({ timeout: 3000 });
  expect(await onPage()).toEqual(before);
});

test("every id Ask is described by is an element on the page, after an answer and with a date that can't be read", async ({ open }) => {
  const resolves = async (root: Locator, why: string) => {
    const ids = ((await ask(root).getAttribute("aria-describedby")) ?? "").split(/\s+/).filter(Boolean);
    expect(ids.length, why).toBeGreaterThan(0);
    for (const id of ids) await expect(root.locator(`[id="${id}"]`), `${why}: #${id}`).toHaveCount(1);
  };
  await resolves(await open("answered-today"), "the hint");
  const root = await open("idle");
  await question(root).fill(RETURNS);
  await root.getByLabel("Date").fill("2026-01-10");
  await root.getByLabel("Date").press("Enter");
  await expect(root.getByText(/That isn't a date/)).toBeVisible();
  await resolves(root, "the date error");
});

test("by keyboard alone: type, Tab to Ask, press Enter, get an answer", async ({ open, page }) => {
  const root = await open("idle");
  await question(root).focus();
  await page.keyboard.type(RETURNS);
  // The date is on the way: Tab passes through it, and isn't kept in its calendar.
  await page.keyboard.press("Tab");
  await expect(root.getByLabel("Date")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(ask(root)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(result(root)).toBeFocused({ timeout: 3000 });
});

test("on a phone, an answer is brought into view below the header", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("answered-today");
  const top = await headerBottom(page);
  const rect = await box(result(root));
  expect(rect.y).toBeGreaterThanOrEqual(top);
  expect(rect.y).toBeLessThan(PHONE.height);
});

const headerBottom = (page: Page) => page.locator("header.cds--header").evaluate((el) => el.getBoundingClientRect().bottom);
