/**
 * The Ask page in read-only demo mode, inside the real app shell
 * (docs/specs/s4b-1c-demo-page.md), on the built Storybook. Run with
 * `npm run test:storybook`. The list on its own is in demo-list.spec.ts and
 * demo-list-error.spec.ts.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const STATES = [
  "ready", "brightwater-ready", "list-error", "answer-loading", "answered", "answered-past-date", "recorded-same-day", "recorded-on-another-day", "handed-off",
  "brightwater-answered", "not-in-demo", "failed", "ask-again", "failed-then-ended", "ended-on-question",
  "disabled", "disabled-wait-over", "answer-late", "hover", "focus",
] as const;
type State = (typeof STATES)[number];

const WIDTHS = [375, 768, 1280];
const PHONE = { width: 375, height: 667 };
const REFUND = "How long does it take to get my refund after you receive my return?";
const ENDED = "The demo has ended. Reload the page.";

/** `open` shows a state and waits for its play function, which must not fail. */
const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-demo-page--${state}`);
      return page.locator("#storybook-root");
    });
  },
});

const questions = (root: Locator) => root.getByRole("group", { name: "Suggested questions" }).getByRole("listitem").getByRole("button");
// An answer is named for its question, as on the live page. A failure is still "Result".
const result = (root: Locator) => root.getByRole("group", { name: /^(Answer to|Result)/ });
const headerBottom = (page: Page) => page.locator("header.cds--header").evaluate((el) => el.getBoundingClientRect().bottom);

test("no state scrolls sideways on a phone", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
  }
});

test("no state asks anyone to sign in, or says a question was counted", async ({ open }) => {
  test.setTimeout(STATES.length * 10_000);
  for (const state of STATES) {
    const root = await open(state);
    const text = await root.locator("main").innerText();
    expect(text, state).not.toMatch(/sign(ed)?[ -](in|out)|\b(counted|questions left)\b/i);
  }
});

test("the recorded day comes under the card, after the date the answer applies to", async ({ open }) => {
  const root = await open("answered-past-date");
  const text = await result(root).innerText();
  expect(text).toContain("As of January 10, 2026");
  expect(text.indexOf("This answer was recorded on")).toBeGreaterThan(text.indexOf("As of January 10, 2026"));
});

test("on the page, how loading the list ended is announced once, and doesn't move the focus", async ({ open }) => {
  for (const [state, said] of [["ready", "The suggested questions are here."], ["list-error", "The questions didn't load."]] as const) {
    const root = await open(state);
    const status = root.getByRole("group", { name: "Suggested questions" }).getByRole("status").first();
    await expect(status, state).toContainText(said);
    await expect(root.getByText(said, { exact: false }).and(root.getByRole("status")), state).toHaveCount(1);
    expect(await root.evaluate(() => document.activeElement === document.body), state).toBe(true);
  }
});

test("before anything is picked, there is no question box or date picker", async ({ open }) => {
  const root = await open("ready");
  await expect(questions(root).first()).toBeVisible();
  await expect(root.getByRole("textbox")).toHaveCount(0);
  await expect(root.locator("input[type=date], .cds--date-picker")).toHaveCount(0);
  await expect(result(root)).toHaveCount(0);
});

test("picking a question shows its recorded answer and the day it was recorded, and takes the focus there", async ({ open }) => {
  const root = await open("answered");
  const card = result(root);
  await expect(card).toBeFocused();
  await expect(card.getByRole("heading", { name: REFUND })).toBeVisible();
  await expect(card).toContainText("This answer was recorded today.");
  // The date line says the day, so the note doesn't say it again.
  await expect(card).toContainText("As of today, November 22, 2026 (UTC)");
  await expect(card).not.toContainText("recorded on November 22");
});

test("recorded on the day it answers for, but not today, the note says that day; on another day it names it", async ({ open }) => {
  const same = await open("recorded-same-day");
  await expect(result(same)).toContainText("As of November 22, 2026");
  await expect(result(same)).toContainText("This answer was recorded that day.");
  const other = await open("recorded-on-another-day");
  await expect(result(other)).toContainText("As of January 10, 2026");
  await expect(result(other)).toContainText("This answer was recorded on November 22, 2026.");
});

test("a question about the past is sent with its own date and answers as of then", async ({ open }) => {
  const root = await open("answered-past-date");
  await expect(result(root)).toContainText("As of January 10, 2026");
});

test("a handoff and the other company's answer show their recorded cards too", async ({ open }) => {
  for (const state of ["handed-off", "brightwater-answered"] as const) {
    const root = await open(state);
    await expect(result(root), state).toBeFocused();
    await expect(result(root), state).toContainText("This answer was recorded today.");
  }
});

test("a question with no recording shows the not-in-demo card, and no recorded day", async ({ open }) => {
  const root = await open("not-in-demo");
  await expect(result(root)).toContainText("isn't one of them");
  await expect(result(root)).not.toContainText("was recorded on");
});

test("while the answer loads, that is shown", async ({ open }) => {
  const root = await open("answer-loading");
  await expect(root.getByText("Loading the recorded answer")).toBeVisible();
});

test("on a phone, the answer is brought into view below the header", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("answered");
  const box = (await result(root).boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(await headerBottom(page));
  expect(box.y).toBeLessThan(PHONE.height);
});

test("on a wide screen, an answer that starts in view doesn't scroll the page", async ({ page, open }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const root = await open("answered");
  await expect(result(root)).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe("an answer that comes late", () => {
  test("with the focus still on the question, it takes the focus", async ({ open }) => {
    const root = await open("answer-late");
    await questions(root).first().focus();
    await questions(root).first().press("Enter");
    await expect(result(root)).toBeFocused({ timeout: 3000 });
  });

  test("once the reader has moved on, it leaves the focus and the scroll where they are", async ({ page, open }) => {
    await page.setViewportSize(PHONE);
    const root = await open("answer-late");
    await questions(root).first().focus();
    await questions(root).first().press("Enter");
    const elsewhere = questions(root).nth(3);
    await elsewhere.focus();
    const scrolled = await page.evaluate(() => window.scrollY);
    await expect(result(root)).toBeVisible({ timeout: 3000 });
    await expect(elsewhere).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  });
});

test("a list that fails to load on the page says why and offers to load again", async ({ open }) => {
  const root = await open("list-error");
  await expect(root.getByText("The questions didn't load", { exact: true })).toBeVisible();
  await expect(root.getByRole("button", { name: "Load questions again" })).toBeVisible();
});

// The story's play function checks that the same question and date are sent again.
test("a question that fails offers Ask again, which sends the same question and date and gets its answer", async ({ open }) => {
  const root = await open("ask-again");
  await expect(result(root).getByRole("heading", { name: REFUND })).toBeVisible();
  await expect(result(root)).toContainText("This answer was recorded today.");
  await expect(result(root).getByRole("button", { name: /again$/ })).toHaveCount(0);
});

test("a recorded answer is named for its question, and a reader who moved on is told in the live region", async ({ open }) => {
  const root = await open("answered");
  await expect(root.getByRole("group", { name: `Answer to: ${REFUND}`, exact: true })).toBeFocused();
  const late = await open("answer-late");
  await questions(late).first().focus();
  await questions(late).first().press("Enter");
  await questions(late).nth(3).focus();
  await expect(result(late)).toBeVisible({ timeout: 3000 });
  await expect(late.getByRole("status").filter({ hasText: "Answer to: " })).toHaveCount(1);
});

test("a question that fails says why, and offers Ask again", async ({ open }) => {
  const root = await open("failed");
  await expect(root.getByRole("alert")).toContainText("Something went wrong on Canon's side.");
  await expect(result(root).getByRole("button", { name: "Ask again" })).toBeVisible();
  await expect(result(root)).toBeFocused();
});

test.describe("when the demo has ended on a question", () => {
  test("it says so once, through the failure's alert, and offers Reload page, always enabled", async ({ open }) => {
    const root = await open("ended-on-question");
    await expect(root.getByRole("alert")).toHaveCount(1);
    await expect(root.getByRole("alert")).toContainText(ENDED);
    const reload = result(root).getByRole("button", { name: "Reload page" });
    await expect(reload).toHaveAttribute("aria-disabled", "false");
    await expect(result(root).getByRole("button", { name: "Ask again" })).toHaveCount(0);
    await expect(result(root)).toBeFocused();
  });

  test("after Ask again, the same button keeps the focus and says Reload page", async ({ open }) => {
    const root = await open("failed-then-ended");
    const reload = result(root).getByRole("button", { name: "Reload page" });
    await expect(reload).toBeFocused();
    await expect(root.getByRole("alert")).toContainText(ENDED);
  });

  test("Reload page reloads the page", async ({ page, open }) => {
    const root = await open("ended-on-question");
    await Promise.all([page.waitForEvent("framenavigated"), result(root).getByRole("button", { name: "Reload page" }).click()]);
  });
});

test("during the wait after too many requests, no question can be picked, and after it they can", async ({ open }) => {
  const root = await open("disabled");
  // The picked question was disabled under the focus, which still goes to the result.
  await expect(result(root)).toBeFocused();
  for (const question of await questions(root).all()) await expect(question).toBeDisabled();
  await expect(result(root).getByRole("button", { name: /^Ask again/ })).toHaveAttribute("aria-disabled", "true");
  const over = await open("disabled-wait-over");
  await expect(questions(over).first()).toBeEnabled();
});

for (const width of WIDTHS) {
  test(`at ${width}px, a question reached by keyboard, forwards or backwards, is never behind the header`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 600 });
    const root = await open("ready");
    await root.getByRole("button", { name: "Show all", exact: true }).click();
    const count = await questions(root).count();
    expect(count).toBeGreaterThan(6);
    const top = await headerBottom(page);
    const check = async (i: number, way: string) => {
      const box = (await questions(root).nth(i).boundingBox())!;
      expect(box.y, `question ${i + 1}, ${way}`).toBeGreaterThanOrEqual(top);
      expect(box.y + box.height, `question ${i + 1}, ${way}`).toBeLessThanOrEqual(600);
    };
    await questions(root).first().focus();
    for (let i = 1; i < count; i++) {
      await page.keyboard.press("Tab");
      await expect(questions(root).nth(i)).toBeFocused();
      await check(i, "forwards");
    }
    // Scrolled to the bottom, then backwards through the list to the first question.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    for (let i = count - 2; i >= 0; i--) {
      await page.keyboard.press("Shift+Tab");
      await expect(questions(root).nth(i)).toBeFocused();
      await check(i, "backwards");
    }
  });
}
