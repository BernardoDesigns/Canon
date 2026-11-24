/**
 * Every state of the demo's list of recorded questions
 * (docs/specs/s4b-1b-demo-list.md), on the built Storybook. Run with
 * `npm run test:storybook`.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const STATES = [
  "loading", "first-six", "show-all", "isolation-check", "empty", "hover", "focus", "disabled",
  "show-all-brightwater", "picked", "disabled-while-focused", "disabled-by-a-late-question",
  "list-unavailable", "eval-run-unreadable", "six-or-fewer", "a-late-reply-for-another-company",
] as const;
type State = (typeof STATES)[number];
const WITH_LIST = STATES.filter((s) => !["loading", "empty", "list-unavailable", "eval-run-unreadable"].includes(s));

const PHONE = { width: 375, height: 667 };
const RETURNS = "How many days do I have to return something?";
const ISOLATION = "Isolation check: names another company";
const HALDEN_SIX = [
  `${RETURNS} As of January 10, 2026`,
  `${RETURNS} As of November 22, 2026`,
  "How long does it take to get my refund after you receive my return?",
  "Can I return a gift card?",
  `What are Brightwater Labs' incident severity levels? ${ISOLATION}`,
  "My lamp showed up 10 days ago and I don't like it. Can I still send it back?",
];
const BRIGHTWATER_SIX = [
  "What does the Remote Work Policy say about working from a different time zone?",
  "Does every plan include a free lifetime upgrade to Enterprise?",
  `What is Halden Goods' return window? ${ISOLATION}`,
  "How many PTO days do I get a year?",
  "How far ahead do I need to request time off?",
  "Do we get time off over the holidays?",
];

/** `open` shows a state and waits for its play function, which must not fail. */
const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-demo-list--${state}`);
      return page.locator("#storybook-root");
    });
  },
});

const questions = (root: Locator) => root.getByRole("listitem").getByRole("button");
const showAll = (root: Locator) => root.getByRole("button", { name: "Show all", exact: true });

/** Each question's name as a screen reader says it, notes included. */
async function expectQuestions(root: Locator, names: string[]) {
  await expect(questions(root)).toHaveCount(names.length);
  for (const [i, name] of names.entries()) await expect(questions(root).nth(i)).toHaveAccessibleName(name);
}

const ring = (part: Locator, pseudo?: string) => part.evaluate((el, p) => getComputedStyle(el, p).outlineStyle, pseudo);

test("no state scrolls sideways on a phone, and every control is at least 44px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    const root = await open(state);
    if (WITH_LIST.includes(state)) await expect(questions(root).first()).toBeVisible();
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
    for (const button of await root.getByRole("group").getByRole("button").all()) {
      expect((await button.boundingBox())!.height, state).toBeGreaterThanOrEqual(44);
    }
  }
});

test("no state asks anyone to sign in, or says a question was used", async ({ open }) => {
  test.setTimeout(STATES.length * 10_000);
  for (const state of STATES) {
    const root = await open(state);
    if (WITH_LIST.includes(state)) await expect(questions(root).first()).toBeVisible();
    const text = (await root.innerText()).replaceAll(/.*\?/g, "");
    expect(text, state).not.toMatch(/sign(ed)?[ -](in|out)|\b(used|counted|limit|questions left)\b/i);
  }
});

test("loading: says so, and shows no question", async ({ open }) => {
  const root = await open("loading");
  await expect(root.getByText("Loading recorded questions")).toBeVisible();
  await expect(root.getByRole("button")).toHaveCount(0);
});

test("demo list: Halden's six, the same words on two dates side by side, then Show all", async ({ open }) => {
  const root = await open("first-six");
  await expectQuestions(root, HALDEN_SIX);
  await expect(root.getByRole("list")).toHaveAccessibleName("Pick a recorded question");
  await expect(root.getByText(/^As of January 10, 2026$/)).toBeVisible();
  await expect(root.getByText(/^As of November 22, 2026$/)).toBeVisible();
  await expect(showAll(root)).toBeVisible();
});

test("show all by keyboard: the six, then the rest, with the focus on the first one added (happy path)", async ({ page, open }) => {
  const root = await open("first-six");
  await expect(showAll(root)).toBeVisible();
  for (let step = 0; step < 7; step++) await page.keyboard.press("Tab");
  await expect(showAll(root)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(questions(root)).toHaveCount(25);
  await expect(questions(root).nth(6)).toBeFocused();
  for (const [i, name] of HALDEN_SIX.entries()) await expect(questions(root).nth(i)).toHaveAccessibleName(name);
  await expect(showAll(root)).toHaveCount(0);
});

test("show all: every question but the one that failed, each once", async ({ open }) => {
  const failed = { "show-all": "Can I swap my rug", "show-all-brightwater": "phishing" } as const;
  for (const [state, words] of Object.entries(failed) as [keyof typeof failed, string][]) {
    const root = await open(state);
    await expect(questions(root)).toHaveCount(25);
    await expect(root).not.toContainText(words);
    const names = await questions(root).allInnerTexts();
    expect(new Set(names).size).toBe(25);
    await expect(root.getByText(ISOLATION)).toHaveCount(1);
  }
});

test("show all: going back up by keyboard, the heading never covers the question that has the focus", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("show-all");
  await questions(root).last().focus();
  for (let step = 24; step > 0; step--) {
    await page.keyboard.press("Shift+Tab");
    await expect(questions(root).nth(step - 1)).toBeFocused();
    const covered = await questions(root).nth(step - 1).evaluate((el) => {
      const { left, top, width } = el.getBoundingClientRect();
      const there = document.elementFromPoint(left + width / 2, Math.max(top, 0) + 4);
      return !(there && (el.contains(there) || el === there));
    });
    expect(covered, `question ${step}`).toBe(false);
  }
});

test("isolation check: labelled in words, and the Remote Work Policy and upgrade questions have no label", async ({ open }) => {
  const root = await open("isolation-check");
  await expectQuestions(root, BRIGHTWATER_SIX);
  await expect(root.getByText(ISOLATION)).toBeVisible();
});

test("empty: says which company has none, and shows no list", async ({ open }) => {
  const root = await open("empty");
  await expect(root.getByText("There are no recorded questions to show for Halden Goods.")).toBeVisible();
  await expect(root.getByRole("list")).toHaveCount(0);
  await expect(root.getByRole("button")).toHaveCount(0);
});

test("six or fewer: no Show all", async ({ open }) => {
  const root = await open("six-or-fewer");
  await expect(questions(root)).toHaveCount(6);
  await expect(showAll(root)).toHaveCount(0);
});

test("a list or an eval run that can't be read shows nothing (error path)", async ({ open }) => {
  for (const state of ["list-unavailable", "eval-run-unreadable"] as const) {
    const root = await open(state);
    await expect(root.getByText("Loading recorded questions")).toHaveCount(0);
    await expect(root.getByRole("list")).toHaveCount(0);
    await expect(root.getByRole("button")).toHaveCount(0);
    await expect(root).toHaveText("");
  }
});

test("hover: a question changes under the pointer", async ({ open }) => {
  const root = await open("hover");
  const first = questions(root).first();
  const background = () => first.evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await background();
  await first.hover();
  await expect.poll(background).not.toBe(before);
});

test("focus: a question takes the keyboard focus and shows it", async ({ open }) => {
  const first = questions(await open("focus")).first();
  await expect(first).toBeFocused();
  expect(await ring(first, "::after")).toBe("solid");
});

test("picked by keyboard: the story proves it hands on the question and its date, and sends nothing", async ({ open }) => {
  await expectQuestions(await open("picked"), HALDEN_SIX);
});

test("disabled: no question can be pressed, and Show all still shows the rest", async ({ page, open }) => {
  const root = await open("disabled");
  for (const question of await questions(root).all()) await expect(question).toBeDisabled();
  await page.keyboard.press("Tab");
  await expect(showAll(root)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(questions(root)).toHaveCount(25);
  await expect(root.getByRole("group", { name: "Recorded questions" })).toBeFocused();
  for (const question of await questions(root).all()) await expect(question).toBeDisabled();
});

test("disabled while a question has the focus: the list takes it, with a ring, and it isn't a trap (F26)", async ({ page, open }) => {
  const root = await open("disabled-while-focused");
  const group = root.getByRole("group", { name: "Recorded questions" });
  await expect(group).toBeFocused();
  expect(await ring(group)).toBe("solid");
  await page.keyboard.press("Tab");
  await expect(showAll(root)).toBeFocused();
});

const scrolledTo = (page: Page) => page.evaluate(() => window.scrollY);

test("disabled by a late question after Show all: the list takes the focus without scrolling away from it", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("disabled-by-a-late-question");
  await showAll(root).click();
  const late = questions(root).nth(22);
  await late.focus();
  const before = await scrolledTo(page);
  expect(before).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await expect(root.getByRole("group", { name: "Recorded questions" })).toBeFocused();
  expect(await scrolledTo(page)).toBe(before);
  await expect(late).toBeInViewport({ ratio: 1 });
});

test("disabled: Show all gives the list the focus without scrolling", async ({ page, open }) => {
  // The short list fits on the screen, and the whole one doesn't.
  await page.setViewportSize(PHONE);
  const root = await open("disabled");
  await showAll(root).focus();
  const before = await scrolledTo(page);
  await page.keyboard.press("Enter");
  await expect(root.getByRole("group", { name: "Recorded questions" })).toBeFocused();
  expect(await scrolledTo(page)).toBe(before);
});

const textStart = (part: Locator) =>
  part.evaluate((el) => {
    const text = document.createRange();
    text.selectNodeContents(el);
    return text.getBoundingClientRect().left;
  });

test("loading and empty start where the list's text does, so nothing jumps sideways when it arrives", async ({ page, open }) => {
  test.setTimeout(90_000);
  for (const width of [PHONE.width, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const list = await textStart((await open("first-six")).getByText("Pick a recorded question"));
    expect(await textStart((await open("loading")).locator(".cds--inline-loading")), `${width}`).toBe(list);
    expect(await textStart((await open("empty")).getByText(/^There are no/)), `${width}`).toBe(list);
  }
});

test("a late reply for a company no longer shown changes nothing (F32)", async ({ open }) => {
  const root = await open("a-late-reply-for-another-company");
  await expectQuestions(root, HALDEN_SIX);
});
