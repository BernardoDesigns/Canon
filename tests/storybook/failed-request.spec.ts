/**
 * Every state of a request that doesn't work
 * (docs/specs/s4b-1a-card-and-failures.md), on the built Storybook. Run with
 * `npm run test:storybook`.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import { test as base } from "./fixtures.ts";

const STATES = [
  "server-error", "network-error", "too-many-requests", "too-many-requests-wait-over", "unknown-error", "hover", "focus", "disabled",
  "unknown-error-not-canons", "too-many-requests-counting-down", "asked-again-and-answered", "asked-again-and-failed-again",
  "an-older-reply-last",
] as const;
type State = (typeof STATES)[number];

const PHONE = { width: 375, height: 667 };
const QUESTION = "How many days do I have to return something?";
const TITLE = "This question wasn't answered";
const WHY = {
  server: "Something went wrong on Canon's side. This attempt didn't use up a question.",
  connection: "The connection to Canon was lost. If Canon had already answered, it may still count.",
  requests: "Too many requests came from your network in the last minute. Other people on it count too.",
  unknown: "No such knowledge base.",
  notCanons: "Canon got a reply it didn't understand. This attempt may still count as a question.",
};
const WIDTHS = [PHONE.width, 768, 1280];

/** `open` shows a state and waits for its play function, which must not fail. */
const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-failed-request--${state}`);
      return page.getByRole("article");
    });
  },
});

const copyButton = (card: Locator) => card.getByRole("button", { name: "Copy for a person" });
const askAgain = (card: Locator) => card.getByRole("button", { name: "Ask again", exact: true });
const askingAgain = (card: Locator) => card.getByRole("button", { name: "Asking again", exact: true });
const copyStatus = (card: Locator) => card.getByRole("status").filter({ hasText: /^Cop/ });
/** What a screen reader hears about the wait. */
const waitStatus = (card: Locator) => card.locator(".cds--visually-hidden[role=status]");
/** In whole pixels: the running label is two pieces of text, which the browser rounds to 1/64 of one. */
async function box(part: Locator) {
  const { x, y, width, height } = (await part.boundingBox())!;
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

/** Anything a failed request's card must show, and must not. */
async function expectFailed(card: Locator, why: string) {
  await expect(card.getByRole("heading")).toHaveText(QUESTION);
  await expect(card.getByText("As of January 10, 2026", { exact: true })).toBeVisible();
  await expect(card.getByRole("alert")).toContainText(TITLE);
  await expect(card.getByRole("alert")).toContainText(why);
  await expect(copyButton(card)).toBeEnabled();
  await expect(card.locator("blockquote")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "AI How this was made" })).toHaveCount(0);
}

/** The recorded answer for the past date. The same question on the other recorded date says 14 days. */
async function expectAnswered(card: Locator) {
  const { answer } = fixtures("halden-goods").answers.find((e) => e.question === QUESTION && e.as_of === "2026-01-10")!;
  await expect(card.getByText("As of January 10, 2026")).toBeVisible();
  await expect(card.getByText(answer.answer!)).toBeVisible();
  await expect(card.getByRole("alert")).toHaveCount(0);
}

/** Opens the running countdown with the page's clock in the test's hands. */
async function openCountingDown(page: Page, open: (state: State) => Promise<Locator>) {
  await page.clock.install({ time: new Date("2026-11-22T12:00:00Z") });
  const card = await open("too-many-requests-counting-down");
  await expect(card.getByText(/in \d+ seconds/).first()).toBeVisible();
  await page.clock.pauseAt(new Date("2026-11-22T12:00:20Z"));
  return card;
}

test("no state scrolls sideways on a phone, and every control is at least 44px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    const card = await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
    for (const button of await card.locator("button.cds--btn").all()) {
      expect((await button.boundingBox())!.height, state).toBeGreaterThanOrEqual(44);
    }
  }
});

test("server error: what happened, Copy for a person and Ask again (error path)", async ({ open }) => {
  const card = await open("server-error");
  await expectFailed(card, WHY.server);
  await expect(askAgain(card)).toBeEnabled();
  await expect(waitStatus(card)).toBeEmpty();
});

test("network error: what happened, Copy for a person and Ask again", async ({ open }) => {
  const card = await open("network-error");
  await expectFailed(card, WHY.connection);
  await expect(askAgain(card)).toBeEnabled();
});

test("unknown error: what happened and Copy for a person, and no Ask again", async ({ open }) => {
  const card = await open("unknown-error");
  await expectFailed(card, WHY.unknown);
  await expect(card.getByRole("button")).toHaveCount(1);
});

test("unknown error that isn't Canon's: says so in Canon's words, and none of the reply's", async ({ open }) => {
  const card = await open("unknown-error-not-canons");
  await expectFailed(card, WHY.notCanons);
  await expect(card).not.toContainText("Unexpected response");
  // Reload page and Copy for a person, with no Ask again (docs/specs/s4b-2b-limits-and-failures.md).
  await expect(card.getByRole("button")).toHaveCount(2);
  await expect(card.getByRole("button").first()).toHaveAccessibleName("Reload page");
  await expect(card.getByRole("button").last()).toHaveAccessibleName("Copy for a person");
});

for (const width of WIDTHS) {
  test(`at ${width}px, Ask again comes first and the copy message is under Copy for a person`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    for (const state of ["server-error", "too-many-requests", "too-many-requests-wait-over"] as const) {
      const card = await open(state);
      expect(await card.getByRole("button").allTextContents(), state).toEqual([
        expect.stringMatching(/^Ask again/),
        "Copy for a person",
      ]);
      await page.keyboard.press("Tab");
      await expect(askAgain(card)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(copyButton(card)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(copyStatus(card)).not.toBeEmpty();

      const [first, copy, message] = [await box(askAgain(card)), await box(copyButton(card)), await box(copyStatus(card))];
      if (width === PHONE.width) {
        expect(first.y + first.height, state).toBeLessThan(copy.y);
        expect(first.x, state).toBe(copy.x);
      } else {
        expect(first.x + first.width, state).toBeLessThan(copy.x);
        expect(first.y, state).toBe(copy.y);
      }
      // The room held for the message doesn't stretch the button beside it.
      expect(first.height, state).toBe(copy.height);
      expect(message.x, state).toBe(copy.x);
      expect(message.y - (copy.y + copy.height), state).toBe(12);
    }
  });
}

test("too many requests: Ask again is disabled, shows the time left and sends nothing", async ({ open }) => {
  const card = await open("too-many-requests");
  await expectFailed(card, WHY.requests);
  await expect(askAgain(card)).toBeDisabled();
  await expect(askAgain(card).getByText("Ask again in 42 seconds").first()).toBeVisible();
  await askAgain(card).click({ force: true });
  await askAgain(card).focus();
  await card.page().keyboard.press("Enter");
  await expectFailed(card, WHY.requests);
  await expect(askingAgain(card)).toHaveCount(0);
});

for (const theme of ["light", "dark"] as const) {
  test(`too many requests: the time left is readable in ${theme}, though the button is disabled`, async ({ page, origin }) => {
    await page.goto(`${origin}/iframe.html?id=ask-failed-request--too-many-requests&viewMode=story&globals=theme:${theme}`);
    const ratio = await askAgain(page.getByRole("article")).evaluate((el) => {
      // One pixel of the page, then of the button on top of it, which is see-through in dark.
      const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const linear = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      const paint = (color: string) => {
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => linear(v / 255));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      paint(getComputedStyle(document.body).getPropertyValue("--cds-background"));
      const behind = paint(getComputedStyle(el).backgroundColor);
      const text = paint(getComputedStyle(el).color);
      return (Math.max(behind, text) + 0.05) / (Math.min(behind, text) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
}

test("too many requests with no wait given: counts down from 60 seconds, then enables itself and answers", async ({ page, open }) => {
  const card = await openCountingDown(page, open);
  const button = askAgain(card);
  // Part way through, nothing readable says 60 seconds: not the region, which is empty, nor the button's own label.
  await expect(waitStatus(card)).toBeEmpty();
  // The first of the two labels in the button. The other is unseen, and holds the space.
  const label = button.locator("> span > span").first();
  const left = async () => Number((await label.textContent())!.match(/\d+/)![0]);
  const before = await left();
  await page.clock.runFor(1_000);
  await expect.poll(left).toBe(before - 1);
  await page.clock.runFor((before - 2) * 1_000);
  await expect(label).toHaveText("Ask again in 1 second");
  await expect(button).toBeDisabled();
  await page.clock.runFor(1_000);
  await expect(button).toBeEnabled();
  await expect(label).toHaveText("Ask again");
  await page.clock.resume();
  await button.click();
  await expectAnswered(card);
});

test("too many requests: only the wait's start and end are announced, and the focus stays", async ({ page, open }) => {
  await page.clock.install({ time: new Date("2026-11-22T12:00:00Z") });
  // Watched from the moment it exists: it is empty at first, so the start is heard too.
  await page.addInitScript(() => {
    const w = window as unknown as { __heard: string[] };
    w.__heard = [];
    const look = () => {
      const region = document.querySelector(".cds--visually-hidden[role=status]");
      if (region && region.textContent !== w.__heard.at(-1)) w.__heard.push(region.textContent ?? "");
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const card = await open("too-many-requests-counting-down");
  const button = askAgain(card);
  await button.focus();
  await expect(waitStatus(card)).toHaveText("You can ask again in 60 seconds.");
  await page.clock.pauseAt(new Date("2026-11-22T12:00:10Z"));
  for (let second = 10; second < 59; second++) {
    await page.clock.runFor(1_000);
    await expect(button).toBeFocused();
    await expect(waitStatus(card)).toBeEmpty();
  }
  await expect(button).toBeDisabled();
  await page.clock.runFor(3_000);
  await expect(button).toBeEnabled();
  await expect(waitStatus(card)).toHaveText("You can ask again now.");
  await page.clock.runFor(4_000);
  await expect(waitStatus(card)).toBeEmpty();
  await expect(button).toBeFocused();
  const heard = await page.evaluate(() => (window as unknown as { __heard: string[] }).__heard);
  expect(heard).toEqual(["", "You can ask again in 60 seconds.", "", "You can ask again now.", ""]);
});

test("too many requests wait over: Ask again is enabled, shows no time, and answers", async ({ open }) => {
  const card = await open("too-many-requests-wait-over");
  await expect(waitStatus(card)).toHaveText("You can ask again now.");
  await expectFailed(card, WHY.requests);
  await expect(askAgain(card)).toBeEnabled();
  await expect(askAgain(card).locator("> span > span").first()).toHaveText("Ask again");
  await askAgain(card).click();
  await expectAnswered(card);
});

for (const width of WIDTHS) {
  test(`nothing moves when Ask again is pressed at ${width}px`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    const before = await open("server-error");
    const boxes = [await box(before), await box(askAgain(before)), await box(copyButton(before))];
    const pressed = await open("disabled");
    expect([await box(pressed), await box(askingAgain(pressed)), await box(copyButton(pressed))]).toEqual(boxes);
  });

  test(`nothing moves when the wait ends at ${width}px, or when something is copied`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    const card = await openCountingDown(page, open);
    const boxes = async () => [await box(card), await box(copyButton(card)), await box(askAgain(card))];
    const before = await boxes();
    await page.clock.runFor(55_000);
    expect(await boxes()).toEqual(before);
    await page.clock.runFor(10_000);
    await expect(askAgain(card)).toBeEnabled();
    expect(await boxes()).toEqual(before);
    await copyButton(card).click();
    await page.clock.runFor(200);
    await expect(copyStatus(card)).not.toBeEmpty();
    expect(await boxes()).toEqual(before);
  });
}

test("Copy for a person copies the question, its date and what happened", async ({ page, context, origin, open }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const reasons = [
    ["server-error", WHY.server],
    ["network-error", WHY.connection],
    ["too-many-requests", WHY.requests],
    ["unknown-error", WHY.unknown],
    ["unknown-error-not-canons", WHY.notCanons],
  ] as const;
  for (const [state, why] of reasons) {
    const card = await open(state);
    await copyButton(card).focus();
    await page.keyboard.press("Enter");
    await expect(copyStatus(card)).toHaveText("Copied: the question, its date and what happened");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied, state).toBe(`Question: ${QUESTION}\nAs of: January 10, 2026\nWhat happened: ${why}`);
  }
});

test("where copying is blocked, the same three can be selected", async ({ page, open }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  const card = await open("server-error");
  await copyButton(card).click();
  await expect(copyStatus(card)).toHaveText(/^Copying is blocked here/);
  const selected = await card.evaluate((el) => {
    getSelection()!.selectAllChildren(el);
    return getSelection()!.toString();
  });
  for (const part of [QUESTION, "January 10, 2026", WHY.server]) expect(selected).toContain(part);
});

test("asked again by keyboard and answered: same question and date, and focus on the answer (happy path)", async ({ page, open }) => {
  const card = await open("server-error");
  await page.keyboard.press("Tab");
  await expect(askAgain(card)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectAnswered(card);
  // An answer is named for its question.
  await expect(page.getByRole("group", { name: /^Answer to: / })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(card.getByRole("button", { name: "AI How this was made" })).toBeFocused();
});

test("asked again and answered: the story proves both requests are the same", async ({ open }) => {
  await expectAnswered(await open("asked-again-and-answered"));
});

test("asked again and failed again: announced again, and the focus stays until Ask again goes", async ({ page, open }) => {
  const card = await open("asked-again-and-failed-again");
  await expectFailed(card, WHY.server);
  const firstAlert = await card.getByRole("alert").elementHandle();
  await copyButton(card).click();
  await expect(copyStatus(card)).not.toBeEmpty();

  // The same failure again. What was copied is still right, and the alert is a new one.
  await askAgain(card).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => firstAlert!.evaluate((el) => el.isConnected)).toBe(false);
  await expectFailed(card, WHY.server);
  await expect(askAgain(card)).toBeFocused();
  await expect(copyStatus(card)).not.toBeEmpty();

  // A different failure, so "Copied" would be about words that are gone.
  await page.keyboard.press("Enter");
  await expectFailed(card, WHY.connection);
  await expect(askAgain(card)).toBeFocused();
  await expect(copyStatus(card)).toHaveCount(0);

  await page.keyboard.press("Enter");
  await expectFailed(card, WHY.unknown);
  await expect(askAgain(card)).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Result" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(copyButton(card)).toBeFocused();
});

test("disabled: Ask again waits for its reply, keeps the focus with a ring, and says it is asking", async ({ page, open }) => {
  const card = await open("disabled");
  await expect(waitStatus(card)).toHaveText("Asking again.");
  await expectFailed(card, WHY.server);
  await expect(askingAgain(card)).toBeDisabled();
  await expect(askingAgain(card)).toBeFocused();
  expect(await askingAgain(card).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  // It isn't a trap: the other button is one step on.
  await page.keyboard.press("Tab");
  await expect(copyButton(card)).toBeFocused();
});

test("an older reply arriving last never replaces a newer one (F32)", async ({ open }) => {
  const card = await open("an-older-reply-last");
  await expect(card.getByRole("heading")).toHaveText("Is shipping free?");
  await expect(card.getByRole("alert")).toHaveCount(0);
});

test("hover: Ask again changes under the pointer", async ({ open }) => {
  const card = await open("hover");
  const background = () => askAgain(card).evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await background();
  await askAgain(card).hover();
  await expect.poll(background).not.toBe(before);
});

test("focus: Ask again takes the keyboard focus and shows it", async ({ open }) => {
  const card = await open("focus");
  await expect(askAgain(card)).toBeFocused();
  expect(await askAgain(card).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
});
